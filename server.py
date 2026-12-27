#!/usr/bin/env python3
"""
METIN2 ETERNAL — Zero-dependency Async HTTP + RFC 6455 WebSocket Multiplayer Server
Runs on Python 3.10+ (tested on Python 3.14).
Serves the 3D WebGL client over HTTP and handles real-time multiplayer state over /ws.
"""

import asyncio
import base64
import gzip
import hashlib
import json
import math
import mimetypes
import os
import random
import secrets
import socket
import struct
import time
import urllib.parse
from pathlib import Path

HOST = "0.0.0.0"
PORT = int(os.environ.get("PORT", "8080"))
ROOT_DIR = Path(__file__).parent.resolve()
PUBLIC_DIR = ROOT_DIR / "public"
_GZIP_CACHE: dict[tuple[str, int], bytes] = {}
SAVES_FILE = ROOT_DIR / "saves.json"
ACCOUNTS_FILE = ROOT_DIR / "accounts.json"
SESSIONS_FILE = ROOT_DIR / "sessions.json"

WS_MAGIC = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"


def load_accounts():
    if ACCOUNTS_FILE.exists():
        try:
            return json.loads(ACCOUNTS_FILE.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def write_accounts(data):
    try:
        ACCOUNTS_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception:
        pass


def load_sessions():
    if SESSIONS_FILE.exists():
        try:
            return json.loads(SESSIONS_FILE.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def write_sessions(data):
    try:
        SESSIONS_FILE.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    except Exception:
        pass


def hash_password(password: str, salt: str = None):
    salt = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 60000)
    return salt, base64.b64encode(dk).decode("ascii")


ACCOUNTS = load_accounts()
SESSIONS: dict[str, str] = load_sessions()  # token -> username_lower (persisted across restarts!)

# ---------------------------------------------------------------------------
# World Monster & Metin Stone Definitions (Authoritative Server State)
# ---------------------------------------------------------------------------
MOB_TEMPLATES = {
    "dog": {
        "name": "Yabani Köpek", "level": 1, "maxHp": 340, "atk": 28, "def": 6,
        "speed": 5.6, "aggro": 13.0, "attackRange": 2.4, "attackCd": 1.25,
        "exp": 48, "yangMin": 30, "yangMax": 70, "radius": 0.9, "isBoss": False,
        "drops": [("red_pot_s", 0.16), ("wolf_claw", 0.12), ("sword_0", 0.05), ("armor_0", 0.04)]
    },
    "wolf": {
        "name": "Aç Alfa Kurt", "level": 3, "maxHp": 640, "atk": 46, "def": 12,
        "speed": 6.4, "aggro": 15.0, "attackRange": 2.5, "attackCd": 1.15,
        "exp": 90, "yangMin": 60, "yangMax": 125, "radius": 1.0, "isBoss": False,
        "drops": [("red_pot_s", 0.18), ("blue_pot_s", 0.14), ("wolf_claw", 0.18), ("dagger_0", 0.05), ("helm_0", 0.05)]
    },
    "boar": {
        "name": "Yaban Domuzu", "level": 5, "maxHp": 1080, "atk": 68, "def": 18,
        "speed": 5.9, "aggro": 15.0, "attackRange": 2.7, "attackCd": 1.3,
        "exp": 150, "yangMin": 100, "yangMax": 200, "radius": 1.15, "isBoss": False,
        "drops": [("red_pot_m", 0.18), ("bear_gall", 0.15), ("sura_blade_0", 0.06), ("shield_0", 0.06)]
    },
    "tiger": {
        "name": "Kaplan", "level": 6, "maxHp": 1420, "atk": 84, "def": 22,
        "speed": 6.8, "aggro": 16.0, "attackRange": 2.8, "attackCd": 1.1,
        "exp": 210, "yangMin": 140, "yangMax": 270, "radius": 1.25, "isBoss": False,
        "drops": [("red_pot_m", 0.20), ("wolf_claw", 0.22), ("moon_sword", 0.06), ("armor_1", 0.05)]
    },
    "white_tiger": {
        "name": "Beyaz Kaplan", "level": 9, "maxHp": 2350, "atk": 118, "def": 32,
        "speed": 7.1, "aggro": 17.5, "attackRange": 3.0, "attackCd": 1.05,
        "exp": 340, "yangMin": 230, "yangMax": 440, "radius": 1.35, "isBoss": False,
        "drops": [("red_pot_l", 0.18), ("bear_gall", 0.22), ("moon_sword", 0.09), ("blessing_scroll", 0.08)]
    },
    "bear": {
        "name": "Siyah Ayı", "level": 8, "maxHp": 1850, "atk": 102, "def": 28,
        "speed": 5.4, "aggro": 16.0, "attackRange": 3.0, "attackCd": 1.35,
        "exp": 265, "yangMin": 185, "yangMax": 350, "radius": 1.35, "isBoss": False,
        "drops": [("red_pot_m", 0.20), ("blue_pot_m", 0.16), ("bear_gall", 0.22), ("fan_0", 0.07), ("armor_1", 0.06), ("blessing_scroll", 0.05)]
    },
    "savage": {
        "name": "Vahşi Piyade", "level": 11, "maxHp": 2950, "atk": 142, "def": 38,
        "speed": 6.2, "aggro": 17.0, "attackRange": 2.9, "attackCd": 1.15,
        "exp": 420, "yangMin": 295, "yangMax": 530, "radius": 1.15, "isBoss": False,
        "drops": [("red_pot_l", 0.18), ("blue_pot_m", 0.16), ("moon_sword", 0.07), ("blessing_scroll", 0.06), ("enchant_scroll", 0.06)]
    },
    "orc": {
        "name": "Siyah Ork", "level": 15, "maxHp": 5200, "atk": 205, "def": 54,
        "speed": 5.8, "aggro": 18.0, "attackRange": 3.3, "attackCd": 1.35,
        "exp": 760, "yangMin": 520, "yangMax": 920, "radius": 1.45, "isBoss": False,
        "drops": [("red_pot_l", 0.20), ("blue_pot_l", 0.18), ("orc_tooth", 0.24), ("moon_sword", 0.08), ("armor_2", 0.06), ("blessing_scroll", 0.08)]
    },
    "orc_mage": {
        "name": "Ork Büyücüsü", "level": 17, "maxHp": 4400, "atk": 248, "def": 42,
        "speed": 5.3, "aggro": 20.0, "attackRange": 10.5, "attackCd": 1.8,
        "exp": 890, "yangMin": 620, "yangMax": 1080, "radius": 1.25, "isBoss": False,
        "drops": [("blue_pot_l", 0.22), ("orc_tooth", 0.22), ("enchant_scroll", 0.08), ("necklace_1", 0.07), ("earring_1", 0.07)]
    },
    "dark_knight": {
        "name": "Karanlık Şövalye", "level": 22, "maxHp": 9200, "atk": 325, "def": 74,
        "speed": 6.4, "aggro": 20.0, "attackRange": 3.5, "attackCd": 1.2,
        "exp": 1550, "yangMin": 1100, "yangMax": 1950, "radius": 1.5, "isBoss": False,
        "drops": [("red_pot_l", 0.22), ("dragon_blade", 0.06), ("armor_2", 0.08), ("blessing_scroll", 0.12), ("enchant_scroll", 0.12)]
    },
    "lykos": {
        "name": "Lykos (Alfa Lideri)", "level": 10, "maxHp": 9800, "atk": 185, "def": 42,
        "speed": 6.8, "aggro": 20.0, "attackRange": 3.6, "attackCd": 1.35,
        "exp": 1850, "yangMin": 1600, "yangMax": 2800, "radius": 1.9, "isBoss": True,
        "maxStagger": 130,
        "drops": [("moon_sword", 0.45), ("blessing_scroll", 0.55), ("enchant_scroll", 0.40), ("armor_1", 0.35)]
    },
    "orc_chief": {
        "name": "Ork Reisi (Bölge Bossu)", "level": 20, "maxHp": 26500, "atk": 320, "def": 72,
        "speed": 6.0, "aggro": 24.0, "attackRange": 4.4, "attackCd": 1.5,
        "exp": 5800, "yangMin": 5500, "yangMax": 9500, "radius": 2.5, "isBoss": True,
        "maxStagger": 220,
        "drops": [("dragon_blade", 0.55), ("armor_2", 0.50), ("blessing_scroll", 0.80), ("enchant_scroll", 0.65)]
    },
    "flame_king": {
        "name": "Alev Kralı (World Boss)", "level": 26, "maxHp": 58000, "atk": 460, "def": 96,
        "speed": 6.2, "aggro": 26.0, "attackRange": 4.8, "attackCd": 1.45,
        "exp": 14000, "yangMin": 15000, "yangMax": 25000, "radius": 2.9, "isBoss": True,
        "maxStagger": 320,
        "drops": [("dragon_blade", 0.85), ("armor_2", 0.80), ("blessing_scroll", 1.0), ("enchant_scroll", 0.90)]
    },
    "metin_sorrow": {
        "name": "Üzüntü Metini", "level": 5, "maxHp": 4200, "atk": 0, "def": 16,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 720, "yangMin": 750, "yangMax": 1400, "radius": 2.3, "isMetin": True,
        "waveMob": "wolf", "waveCount": 3, "maxStagger": 120,
        "drops": [("blessing_scroll", 0.35), ("enchant_scroll", 0.28), ("moon_sword", 0.22), ("red_pot_m", 0.45)]
    },
    "metin_combat": {
        "name": "Dövüş Metini", "level": 10, "maxHp": 9600, "atk": 0, "def": 28,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 1750, "yangMin": 1800, "yangMax": 3200, "radius": 2.5, "isMetin": True,
        "waveMob": "bear", "waveCount": 4, "maxStagger": 160,
        "drops": [("blessing_scroll", 0.50), ("enchant_scroll", 0.40), ("moon_sword", 0.35), ("armor_1", 0.35)]
    },
    "metin_battle": {
        "name": "Savaş Metini", "level": 15, "maxHp": 18500, "atk": 0, "def": 44,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 3400, "yangMin": 3600, "yangMax": 6200, "radius": 2.7, "isMetin": True,
        "waveMob": "orc", "waveCount": 4, "maxStagger": 200,
        "drops": [("blessing_scroll", 0.65), ("enchant_scroll", 0.55), ("dragon_blade", 0.30), ("armor_2", 0.35)]
    },
    "metin_shadow": {
        "name": "Karanlık Metini", "level": 22, "maxHp": 34000, "atk": 0, "def": 64,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 7200, "yangMin": 7500, "yangMax": 13000, "radius": 2.9, "isMetin": True,
        "waveMob": "dark_knight", "waveCount": 4, "maxStagger": 260,
        "drops": [("blessing_scroll", 0.85), ("enchant_scroll", 0.75), ("poison_sword", 0.35), ("armor_2", 0.45)]
    },
    # NEW BIOME 6: Sohan Dağı / Buzul Zirvesi (Lv.28-34)
    "white_wolf": {
        "name": "Buz Kurdu", "level": 28, "maxHp": 21500, "atk": 325, "def": 72,
        "speed": 7.6, "aggro": 22.0, "attackRange": 3.4, "attackCd": 1.35,
        "exp": 4600, "yangMin": 2600, "yangMax": 4200, "radius": 1.9, "isMetin": False,
        "drops": [("ice_crystal", 0.32), ("red_pot_l", 0.35), ("poison_sword", 0.14), ("shield_1", 0.18)]
    },
    "polar_bear": {
        "name": "Buz Ayısı", "level": 30, "maxHp": 29500, "atk": 380, "def": 86,
        "speed": 6.4, "aggro": 21.0, "attackRange": 3.8, "attackCd": 1.65,
        "exp": 6200, "yangMin": 3400, "yangMax": 5600, "radius": 2.3, "isMetin": False,
        "drops": [("ice_crystal", 0.42), ("blessing_scroll", 0.20), ("armor_3", 0.12), ("poison_sword", 0.18)]
    },
    "frost_fox": {
        "name": "Dokuz Kuyruk (Boss)", "level": 34, "maxHp": 88000, "atk": 520, "def": 108,
        "speed": 7.2, "aggro": 30.0, "attackRange": 5.0, "attackCd": 1.85,
        "exp": 28000, "yangMin": 26000, "yangMax": 42000, "radius": 2.8, "isMetin": False,
        "isBoss": True, "maxStagger": 340,
        "drops": [("dragon_blade", 0.65), ("armor_3", 0.65), ("ice_crystal", 0.90), ("blessing_scroll", 0.90)]
    },
    "metin_death": {
        "name": "Ölüm Metini", "level": 30, "maxHp": 56000, "atk": 0, "def": 88,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 12800, "yangMin": 14000, "yangMax": 22000, "radius": 3.0, "isMetin": True,
        "waveMob": "polar_bear", "waveCount": 4, "maxStagger": 320,
        "drops": [("ice_crystal", 0.85), ("blessing_scroll", 0.85), ("poison_sword", 0.45), ("armor_3", 0.35)]
    },
    # NEW BIOME 7: Şeytan Kulesi / Karanlık Kale (Lv.35-42)
    "azrail": {
        "name": "Azrail • Ölüm Meleği", "level": 40, "maxHp": 165000, "atk": 740, "def": 135,
        "speed": 6.8, "aggro": 34.0, "attackRange": 5.8, "attackCd": 2.0,
        "exp": 65000, "yangMin": 58000, "yangMax": 92000, "radius": 3.5, "isMetin": False,
        "isBoss": True, "maxStagger": 460,
        "drops": [("armor_4", 0.75), ("dragon_blade", 0.85), ("soul_stone", 1.0), ("blessing_scroll", 1.0)]
    },
    "metin_doom": {
        "name": "Kıyamet Metini", "level": 38, "maxHp": 85000, "atk": 0, "def": 112,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 22000, "yangMin": 24000, "yangMax": 38000, "radius": 3.2, "isMetin": True,
        "waveMob": "dark_knight", "waveCount": 5, "maxStagger": 380,
        "drops": [("soul_stone", 0.90), ("dragon_blade", 0.50), ("armor_4", 0.35), ("enchant_scroll", 0.90)]
    },
    # NEW END-GAME BOSSES (Lv.43-50 — Iconic Metin2 Bosses with Mechanics!)
    "yellow_tiger": {
        "name": "Sarı Kaplan Hayaleti (Boss)", "level": 43, "maxHp": 265000, "atk": 1020, "def": 160,
        "speed": 8.6, "aggro": 34.0, "attackRange": 5.4, "attackCd": 1.65,
        "exp": 88000, "yangMin": 75000, "yangMax": 120000, "radius": 3.2, "isMetin": False,
        "isBoss": True, "maxStagger": 480,
        "drops": [("dragon_blade", 0.90), ("armor_4", 0.80), ("soul_stone", 1.0), ("blessing_scroll", 1.0)]
    },
    "desert_tortoise": {
        "name": "Dev Çöl Kaplumbağası (Boss)", "level": 45, "maxHp": 340000, "atk": 1150, "def": 195,
        "speed": 5.6, "aggro": 36.0, "attackRange": 6.2, "attackCd": 2.15,
        "exp": 110000, "yangMin": 95000, "yangMax": 155000, "radius": 4.2, "isMetin": False,
        "isBoss": True, "maxStagger": 560,
        "drops": [("dragon_blade", 1.0), ("armor_4", 0.90), ("soul_stone", 1.0), ("blessing_scroll", 1.0), ("enchant_scroll", 1.0)]
    },
    "blue_dragon": {
        "name": "Beran-Setaou • Mavi Ejderha (Lv.50)", "level": 50, "maxHp": 520000, "atk": 1480, "def": 230,
        "speed": 7.6, "aggro": 40.0, "attackRange": 7.0, "attackCd": 1.95,
        "exp": 185000, "yangMin": 160000, "yangMax": 260000, "radius": 4.6, "isMetin": False,
        "isBoss": True, "maxStagger": 680,
        "drops": [("dragon_blade", 1.0), ("armor_4", 1.0), ("soul_stone", 1.0), ("blessing_scroll", 1.0), ("enchant_scroll", 1.0)]
    },

    # HIGH-LEVEL METIN2 REGIONS (Lv.55 - Lv.200!)
    "spider_guard": {
        "name": "Zehirli Pençe Örümceği", "level": 58, "maxHp": 68000, "atk": 620, "def": 145,
        "speed": 7.4, "aggro": 22.0, "attackRange": 3.8, "attackCd": 1.45,
        "exp": 0, "yangMin": 12000, "yangMax": 20000, "radius": 2.1, "isMetin": False,
        "drops": [("muharebe", 0.14), ("partizan", 0.14), ("blessing_scroll", 0.25)]
    },
    "red_dryad": {
        "name": "Kızıl Hayalet Ağacı", "level": 66, "maxHp": 96000, "atk": 760, "def": 175,
        "speed": 6.4, "aggro": 22.0, "attackRange": 4.2, "attackCd": 1.55,
        "exp": 0, "yangMin": 16000, "yangMax": 28000, "radius": 2.4, "isMetin": False,
        "drops": [("armor_2", 0.18), ("muharebe", 0.18), ("enchant_scroll", 0.25)]
    },
    "metin_jeon": {
        "name": "Jeon-Un Metini", "level": 70, "maxHp": 210000, "atk": 0, "def": 180,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 0, "yangMin": 45000, "yangMax": 75000, "radius": 3.4, "isMetin": True,
        "waveMob": "red_dryad", "waveCount": 4, "maxStagger": 450,
        "drops": [("muharebe", 0.45), ("partizan", 0.45), ("soul_stone", 0.85), ("blessing_scroll", 0.90)]
    },
    "baroness": {
        "name": "Örümcek Barones (Lv.75 Boss)", "level": 75, "maxHp": 720000, "atk": 1680, "def": 260,
        "speed": 7.6, "aggro": 36.0, "attackRange": 6.2, "attackCd": 1.85,
        "exp": 0, "yangMin": 220000, "yangMax": 360000, "radius": 3.8, "isMetin": False,
        "isBoss": True, "maxStagger": 720,
        "drops": [("yari_insan", 0.85), ("titan_kalkan", 0.75), ("soul_stone", 1.0)]
    },
    "setaou_soldier": {
        "name": "Setaou Savaşçısı", "level": 84, "maxHp": 165000, "atk": 980, "def": 225,
        "speed": 7.8, "aggro": 24.0, "attackRange": 4.2, "attackCd": 1.4,
        "exp": 0, "yangMin": 26000, "yangMax": 42000, "radius": 2.1, "isMetin": False,
        "drops": [("poison_sword", 0.22), ("triton_sword", 0.14), ("blessing_scroll", 0.30)]
    },
    "setaou_mage": {
        "name": "Setaou Mistik", "level": 92, "maxHp": 195000, "atk": 1180, "def": 240,
        "speed": 7.2, "aggro": 26.0, "attackRange": 6.5, "attackCd": 1.55,
        "exp": 0, "yangMin": 32000, "yangMax": 52000, "radius": 2.0, "isMetin": False,
        "drops": [("triton_sword", 0.18), ("ruh_kristali_kolye", 0.18), ("enchant_scroll", 0.32)]
    },
    "metin_exile": {
        "name": "Sürgün Metini", "level": 95, "maxHp": 380000, "atk": 0, "def": 250,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 0, "yangMin": 80000, "yangMax": 130000, "radius": 3.5, "isMetin": True,
        "waveMob": "setaou_soldier", "waveCount": 4, "maxStagger": 520,
        "drops": [("triton_sword", 0.45), ("armor_3", 0.55), ("soul_stone", 0.90)]
    },
    "general_yonghan": {
        "name": "General Yonghan (Lv.105 Boss)", "level": 105, "maxHp": 1250000, "atk": 2250, "def": 340,
        "speed": 8.0, "aggro": 38.0, "attackRange": 6.0, "attackCd": 1.75,
        "exp": 0, "yangMin": 380000, "yangMax": 600000, "radius": 3.4, "isMetin": False,
        "isBoss": True, "maxStagger": 820,
        "drops": [("triton_sword", 0.95), ("runik_sword", 0.65), ("kirin_ayakkabi", 0.80)]
    },
    "lava_golem": {
        "name": "Lav Golemi", "level": 118, "maxHp": 320000, "atk": 1520, "def": 310,
        "speed": 6.6, "aggro": 25.0, "attackRange": 4.6, "attackCd": 1.65,
        "exp": 0, "yangMin": 52000, "yangMax": 84000, "radius": 2.5, "isMetin": False,
        "drops": [("runik_sword", 0.16), ("ates_kusu_cizme", 0.18), ("soul_stone", 0.35)]
    },
    "frost_lord": {
        "name": "Nemere Buz Muhafızı", "level": 130, "maxHp": 420000, "atk": 1780, "def": 360,
        "speed": 7.0, "aggro": 26.0, "attackRange": 4.8, "attackCd": 1.6,
        "exp": 0, "yangMin": 68000, "yangMax": 110000, "radius": 2.6, "isMetin": False,
        "drops": [("runik_sword", 0.22), ("titan_kalkan", 0.25), ("blessing_scroll", 0.40)]
    },
    "metin_ember": {
        "name": "Alev Kalesi Metini", "level": 132, "maxHp": 680000, "atk": 0, "def": 350,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 0, "yangMin": 140000, "yangMax": 220000, "radius": 3.6, "isMetin": True,
        "waveMob": "lava_golem", "waveCount": 4, "maxStagger": 640,
        "drops": [("runik_sword", 0.55), ("armor_4", 0.65), ("soul_stone", 1.0)]
    },
    "razador": {
        "name": "Razadör • Kırmızı Ejderha (Lv.140 Boss)", "level": 140, "maxHp": 2150000, "atk": 3100, "def": 460,
        "speed": 7.8, "aggro": 40.0, "attackRange": 6.8, "attackCd": 1.8,
        "exp": 0, "yangMin": 650000, "yangMax": 980000, "radius": 4.0, "isMetin": False,
        "isBoss": True, "maxStagger": 960,
        "drops": [("runik_sword", 1.0), ("armor_4", 1.0), ("yakut_kupe", 0.90), ("ruh_kristali_bilezik", 0.90)]
    },
    "en_tai_warrior": {
        "name": "En-Tai Savaşçısı", "level": 152, "maxHp": 640000, "atk": 2280, "def": 430,
        "speed": 7.6, "aggro": 26.0, "attackRange": 4.6, "attackCd": 1.45,
        "exp": 0, "yangMin": 95000, "yangMax": 155000, "radius": 2.3, "isMetin": False,
        "drops": [("runik_sword", 0.28), ("usta_savasci_kask", 0.25), ("soul_stone", 0.45)]
    },
    "en_tai_destroyer": {
        "name": "En-Tai Yokedicisi", "level": 165, "maxHp": 850000, "atk": 2680, "def": 490,
        "speed": 7.2, "aggro": 28.0, "attackRange": 5.0, "attackCd": 1.55,
        "exp": 0, "yangMin": 125000, "yangMax": 195000, "radius": 2.6, "isMetin": False,
        "drops": [("runik_sword", 0.35), ("titan_kalkan", 0.35), ("enchant_scroll", 0.45)]
    },
    "metin_forest": {
        "name": "Büyülü Orman Metini", "level": 168, "maxHp": 1250000, "atk": 0, "def": 480,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 0, "yangMin": 260000, "yangMax": 400000, "radius": 3.8, "isMetin": True,
        "waveMob": "en_tai_warrior", "waveCount": 4, "maxStagger": 780,
        "drops": [("runik_sword", 0.70), ("armor_4", 0.80), ("soul_stone", 1.0)]
    },
    "jotun_thrym": {
        "name": "Jotun Thrym • Devler Kralı (Lv.175 Boss)", "level": 175, "maxHp": 3600000, "atk": 4200, "def": 590,
        "speed": 7.4, "aggro": 42.0, "attackRange": 7.2, "attackCd": 1.85,
        "exp": 0, "yangMin": 1100000, "yangMax": 1650000, "radius": 4.2, "isMetin": False,
        "isBoss": True, "maxStagger": 1150,
        "drops": [("runik_sword", 1.0), ("armor_4", 1.0), ("titan_kalkan", 1.0), ("ates_kusu_cizme", 1.0)]
    },
    "abyss_knight": {
        "name": "Uçurum Şövalyesi", "level": 185, "maxHp": 1350000, "atk": 3400, "def": 620,
        "speed": 8.0, "aggro": 28.0, "attackRange": 5.0, "attackCd": 1.45,
        "exp": 0, "yangMin": 195000, "yangMax": 310000, "radius": 2.4, "isMetin": False,
        "drops": [("runik_sword", 0.45), ("ruh_kristali_kolye", 0.40), ("soul_stone", 0.65)]
    },
    "metin_chaos": {
        "name": "Kaos Metini", "level": 192, "maxHp": 2100000, "atk": 0, "def": 640,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 0, "yangMin": 450000, "yangMax": 720000, "radius": 4.0, "isMetin": True,
        "waveMob": "abyss_knight", "waveCount": 4, "maxStagger": 920,
        "drops": [("runik_sword", 0.85), ("armor_4", 0.90), ("soul_stone", 1.0)]
    },
    "alastor": {
        "name": "Alastor • Beyaz Ejderha (Lv.200 World Boss)", "level": 200, "maxHp": 6500000, "atk": 5800, "def": 780,
        "speed": 8.2, "aggro": 45.0, "attackRange": 8.2, "attackCd": 1.85,
        "exp": 0, "yangMin": 2500000, "yangMax": 4000000, "radius": 5.5, "isMetin": False,
        "isBoss": True, "maxStagger": 1500,
        "drops": [("runik_sword", 1.0), ("armor_4", 1.0), ("titan_kalkan", 1.0), ("yakut_kupe", 1.0), ("ruh_kristali_bilezik", 1.0)]
    },

    # ULTRA HIGH-LEVEL METIN STONES (Lv.215 - Lv.300!)
    "metin_abyss": {
        "name": "Uçurum Metini (Lv.215)", "level": 215, "maxHp": 2800000, "atk": 0, "def": 680,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 0, "yangMin": 620000, "yangMax": 980000, "radius": 4.0, "isMetin": True,
        "waveMob": "abyss_knight", "waveCount": 4, "maxStagger": 980,
        "drops": [("triton_sword", 0.55), ("runik_sword", 0.45), ("armor_4", 0.65), ("titan_kalkan", 0.55), ("soul_stone", 1.0), ("blessing_scroll", 0.90)]
    },
    "metin_void": {
        "name": "Hiçlik Metini (Lv.235)", "level": 235, "maxHp": 3600000, "atk": 0, "def": 740,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 0, "yangMin": 820000, "yangMax": 1280000, "radius": 4.2, "isMetin": True,
        "waveMob": "abyss_knight", "waveCount": 5, "maxStagger": 1100,
        "drops": [("triton_sword", 0.60), ("runik_sword", 0.55), ("armor_4", 0.70), ("yakut_kupe", 0.60), ("ruh_kristali_kolye", 0.60), ("soul_stone", 1.0)]
    },
    "metin_dragon": {
        "name": "Kadim Ejderha Metini (Lv.255)", "level": 255, "maxHp": 4600000, "atk": 0, "def": 810,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 0, "yangMin": 1100000, "yangMax": 1750000, "radius": 4.4, "isMetin": True,
        "waveMob": "en_tai_destroyer", "waveCount": 5, "maxStagger": 1250,
        "drops": [("runik_sword", 0.65), ("triton_sword", 0.65), ("armor_4", 0.75), ("ruh_kristali_bilezik", 0.65), ("kirin_ayakkabi", 0.65), ("soul_stone", 1.0)]
    },
    "metin_titan": {
        "name": "Titan Metini (Lv.275)", "level": 275, "maxHp": 5800000, "atk": 0, "def": 890,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 0, "yangMin": 1500000, "yangMax": 2350000, "radius": 4.6, "isMetin": True,
        "waveMob": "abyss_knight", "waveCount": 5, "maxStagger": 1400,
        "drops": [("runik_sword", 0.75), ("armor_4", 0.80), ("titan_kalkan", 0.75), ("ates_kusu_cizme", 0.70), ("usta_savasci_kask", 0.70), ("soul_stone", 1.0)]
    },
    "metin_eternal": {
        "name": "Sonsuzluk Metini (Lv.300)", "level": 300, "maxHp": 7500000, "atk": 0, "def": 980,
        "speed": 0.0, "aggro": 0.0, "attackRange": 0.0, "attackCd": 99.0,
        "exp": 0, "yangMin": 2200000, "yangMax": 3600000, "radius": 4.8, "isMetin": True,
        "waveMob": "void_skeleton", "waveCount": 6, "maxStagger": 1650,
        "drops": [("runik_sword", 0.85), ("triton_sword", 0.85), ("armor_4", 0.90), ("titan_kalkan", 0.85), ("yakut_kupe", 0.80), ("ruh_kristali_bilezik", 0.80), ("ates_kusu_cizme", 0.80), ("soul_stone", 1.0)]
    },

    # NEW Lv.200-300 EXTERNAL 3D ASSET MONSTERS & BOSSES!
    "void_skeleton": {
        "name": "Hiçlik İskelet Savaşçısı", "level": 210, "maxHp": 1850000, "atk": 3950, "def": 680,
        "speed": 7.8, "aggro": 26.0, "attackRange": 4.6, "attackCd": 1.45,
        "exp": 0, "yangMin": 260000, "yangMax": 420000, "radius": 2.2, "isMetin": False,
        "drops": [("void_blade", 0.55), ("void_armor", 0.55), ("void_helm", 0.55), ("void_shield", 0.55), ("soul_stone", 1.0)]
    },
    "lich_mage": {
        "name": "Kadim İskelet Büyücüsü", "level": 228, "maxHp": 2150000, "atk": 4450, "def": 720,
        "speed": 7.2, "aggro": 28.0, "attackRange": 7.2, "attackCd": 1.55,
        "exp": 0, "yangMin": 340000, "yangMax": 540000, "radius": 2.1, "isMetin": False,
        "drops": [("void_blade", 0.60), ("void_helm", 0.65), ("void_shield", 0.65), ("titan_necklace", 0.55), ("soul_stone", 1.0)]
    },
    "shadow_reaper": {
        "name": "Gölge İskelet Suikastçısı", "level": 245, "maxHp": 2650000, "atk": 5100, "def": 770,
        "speed": 8.6, "aggro": 28.0, "attackRange": 4.4, "attackCd": 1.25,
        "exp": 0, "yangMin": 420000, "yangMax": 680000, "radius": 2.1, "isMetin": False,
        "drops": [("titan_greatsword", 0.55), ("titan_armor", 0.55), ("titan_necklace", 0.60), ("titan_earring", 0.60), ("soul_stone", 1.0)]
    },
    "titan_golem": {
        "name": "Antik Taş Titan Golemi", "level": 268, "maxHp": 4200000, "atk": 5900, "def": 920,
        "speed": 6.4, "aggro": 30.0, "attackRange": 5.6, "attackCd": 1.75,
        "exp": 0, "yangMin": 650000, "yangMax": 1050000, "radius": 3.2, "isMetin": False,
        "drops": [("titan_greatsword", 0.70), ("titan_armor", 0.70), ("titan_necklace", 0.65), ("titan_earring", 0.65), ("soul_stone", 1.0)]
    },
    "eternal_dragon": {
        "name": "Sonsuzluk Ejderhası (Lv.295 World Boss)", "level": 295, "maxHp": 9800000, "atk": 7600, "def": 1050,
        "speed": 8.2, "aggro": 45.0, "attackRange": 8.5, "attackCd": 1.85,
        "exp": 0, "yangMin": 3800000, "yangMax": 6200000, "radius": 5.0, "isMetin": False,
        "isBoss": True, "maxStagger": 1800,
        "drops": [("eternal_blade", 1.0), ("eternal_armor", 1.0), ("eternal_bracelet", 1.0), ("eternal_boots", 1.0), ("titan_greatsword", 0.90)]
    },
    "lucifer": {
        "name": "😈 LUCIFER • Şeytan Lordu (Lv.300 World Boss)", "level": 300, "maxHp": 16000000, "atk": 9500, "def": 1200,
        "speed": 8.8, "aggro": 48.0, "attackRange": 7.8, "attackCd": 1.65,
        "exp": 0, "yangMin": 9000000, "yangMax": 11500000, "radius": 5.2, "isMetin": False,
        "isBoss": True, "maxStagger": 2200,
        "drops": [("eternal_blade", 1.0), ("eternal_armor", 1.0), ("eternal_bracelet", 1.0), ("eternal_boots", 1.0), ("magic_metal", 1.0), ("soul_stone", 1.0)]
    }
}

# Scale EXP for all mobs to 10% (real Metin2 grind!) & add Warrior/Inner Item drops by level tier!
for _mtype, _tpl in MOB_TEMPLATES.items():
    _tpl["maxHp"] = max(10, int(_tpl["maxHp"] * 0.30))
    _tpl["atk"] = int(_tpl["atk"] * 4.32)
    _tpl["def"] = int(_tpl["def"] * 1.2)
    _lvl = _tpl.get("level", 1)
    if _tpl.get("exp", 0) == 0 or _lvl >= 50:
        _base_need = 120.0 * (1.30 ** max(0, _lvl - 1))
        _share = 0.85 if _tpl.get("isBoss") else (0.35 if _tpl.get("isMetin") else 0.14)
        _tpl["exp"] = int(max(100, _base_need * _share))
    _tpl["exp"] = max(1, int(_tpl["exp"] * 0.003))
    _drops = list(_tpl.get("drops", []))
    _existing_ids = {d[0] for d in _drops}
    _lvl = _tpl.get("level", 1)
    _is_bm = _tpl.get("isBoss") or _tpl.get("isMetin")
    _r = 0.42 if _tpl.get("isBoss") else (0.18 if _tpl.get("isMetin") else 0.03)

    if _lvl >= 5:
        for _iid in ("kaplan_plaka", "gumus_kupe", "gumus_bilezik", "deri_cizme"):
            if _iid not in _existing_ids:
                _drops.append((_iid, _r))
    if _lvl >= 10:
        for _iid in ("kdp_sword", "aslan_plaka", "hayalet_maske", "siyah_yuvarlak", "altin_kolye", "beyaz_altin_kupe", "beyaz_altin_bilezik"):
            if _iid not in _existing_ids:
                _drops.append((_iid, _r))
    if _lvl >= 16:
        for _iid in ("kanli_kilic", "su_perisi", "ejderha_plaka", "altin_tas", "necklace_1", "earring_1", "cennetin_gozu_bilezik", "anka_ayakkabi"):
            if _iid not in _existing_ids:
                _drops.append((_iid, _r))
    if _lvl >= 24:
        for _iid in ("muharebe", "partizan", "ejderha_tanrisi", "korku_maskesi", "kaplan_kalkan", "aslan_agzi", "mor_yakut_kolye", "cennetin_gozu_kupe"):
            if _iid not in _existing_ids:
                _drops.append((_iid, _r))
    if _lvl >= 34:
        for _iid in ("yari_insan", "triton_sword", "runik_sword", "usta_savasci_kask", "titan_kalkan", "ruh_kristali_kolye", "yakut_kupe", "ruh_kristali_bilezik", "kirin_ayakkabi", "ates_kusu_cizme"):
            if _iid not in _existing_ids:
                _drops.append((_iid, _r if _is_bm else _r * 0.6))
    if "soul_stone" not in _existing_ids:
        _drops.append(("soul_stone", 0.03))
    _tpl["drops"] = _drops

# EPIC 1000x1000 World Spawns across 7 Iconic Metin2 Progression Regions (Lv.1-42!)
SPAWN_ZONES = [
    # 1. Yeşil Çayır (East & South-East — Lv 1-6)
    ("dog", 44, 14, 24, 9),
    ("dog", 62, 48, 26, 7),
    ("wolf", 78, 22, 56, 22),
    ("boar", 64, -26, 26, 7),
    ("tiger", 92, 42, 26, 3),
    ("tiger", 52, 66, 24, 3),
    ("tiger", 158, 54, 34, 3),
    ("metin_sorrow", 62, 6, 8, 2),
    ("metin_sorrow", 118, 18, 10, 2),

    # 2. Kızıl Orman (West — Lv 7-13)
    ("bear", -56, 36, 28, 7),
    ("white_tiger", -74, 54, 28, 7),
    ("white_tiger", -96, 18, 26, 6),
    ("white_tiger", -168, -28, 34, 6),
    ("savage", -68, -22, 28, 8),
    ("savage", -118, -14, 30, 7),
    ("savage", -174, 48, 36, 7),
    ("lykos", -102, 72, 4, 1),
    ("metin_combat", -58, 10, 8, 2),
    ("metin_combat", -122, 32, 10, 2),

    # 3. Seungryong / Ork Vadisi (North — Lv 14-20)
    ("orc", 78, -92, 32, 9),
    ("orc", -28, -112, 34, 8),
    ("orc", 18, -188, 38, 8),
    ("orc_mage", 110, -76, 28, 6),
    ("orc_mage", -64, -125, 28, 6),
    ("metin_battle", 82, -108, 10, 2),
    ("metin_battle", -34, -135, 10, 2),
    ("orc_chief", 124, -128, 4, 1),

    # 4. Alev Diyarı (South — Lv 21-27)
    ("dark_knight", -118, -118, 32, 7),
    ("dark_knight", 26, 136, 36, 8),
    ("dark_knight", -42, 206, 38, 7),
    ("orc_mage", -55, 134, 30, 6),
    ("metin_shadow", -138, -136, 10, 2),
    ("metin_shadow", 44, 156, 10, 2),
    ("flame_king", -152, 148, 5, 1),

    # 5. Sohan Dağı / Buzul Zirvesi (Far North-West — Lv 28-34!)
    ("white_wolf", -196, -166, 36, 8),
    ("white_wolf", -268, -198, 40, 8),
    ("polar_bear", -218, -228, 38, 7),
    ("polar_bear", -292, -252, 40, 7),
    ("metin_death", -212, -184, 12, 2),
    ("metin_death", -278, -238, 12, 2),
    ("frost_fox", -258, -264, 5, 1),

    # 6. Şeytan Kulesi / Karanlık Kale (Far South-East — Lv 35-42!)
    ("dark_knight", 196, 196, 38, 9),
    ("dark_knight", 242, 188, 36, 8),
    ("orc_mage", 184, 246, 36, 7),
    ("metin_doom", 206, 224, 12, 2),
    ("metin_doom", 264, 212, 12, 2),
    ("azrail", 244, 240, 5, 1),

    # 7. Jinno Base Surroundings (Around Mavi Kale Köyü at 375, -375 — fair farming for Jinno player!)
    ("dog", 332, -356, 22, 8),
    ("wolf", 352, -320, 48, 16),
    ("boar", 316, -384, 24, 7),
    ("tiger", 300, -326, 26, 3),
    ("bear", 272, -354, 28, 7),
    ("savage", 268, -284, 28, 7),
    ("orc", 244, -244, 28, 6),
    ("metin_sorrow", 322, -342, 8, 2),
    ("metin_combat", 282, -310, 10, 2),

    # 8. Lv.43-50 End-Game Metin2 Boss Arenas!
    ("desert_tortoise", 148, 118, 5, 1),   # Dev Çöl Kaplumbağası (Lv.45) — Güneydoğu Çöl Düzlüğü
    ("yellow_tiger", -178, 198, 5, 1),     # Sarı Kaplan Hayaleti (Lv.43) — Güneybatı Tapınak Yolu
    ("blue_dragon", 295, -85, 5, 1),       # Beran-Setaou Mavi Ejderha (Lv.50) — Doğu Ejderha Vadisi

    # 9. Lv.55-75 Örümcek Zindanı & Kızıl Orman Derinleri (South-West Outer)
    ("spider_guard", -245, 140, 36, 7),
    ("red_dryad", -290, 210, 38, 7),
    ("metin_jeon", -268, 178, 12, 2),
    ("baroness", -310, 255, 5, 1),

    # 10. Lv.80-105 Sürgün Mağarası (Far North)
    ("setaou_soldier", -95, -265, 38, 7),
    ("setaou_mage", -20, -295, 38, 7),
    ("metin_exile", -58, -280, 12, 2),
    ("general_yonghan", 25, -330, 5, 1),

    # 11. Lv.110-140 Ejderha Ateşi & Nemere (Far South)
    ("lava_golem", 55, 275, 38, 7),
    ("frost_lord", -35, 310, 38, 7),
    ("metin_ember", 12, 295, 12, 2),
    ("razador", 18, 355, 5, 1),

    # 12. Lv.145-175 Büyülü Orman (Far West)
    ("en_tai_warrior", -330, -35, 38, 7),
    ("en_tai_destroyer", -355, 45, 38, 7),
    ("metin_forest", -345, 5, 12, 2),
    ("jotun_thrym", -395, 15, 5, 1),

    # 13. Lv.180-200 Uçurum & Alastor Zirvesi (Far East)
    ("abyss_knight", 350, 95, 38, 7),
    ("metin_chaos", 370, 150, 12, 2),
    ("alastor", 405, 185, 5, 1),

    # 14. Lv.150-300 Wide-Spread End-Game Hunting Grounds Across ALL Map Quadrants!
    # North & North-West High Grounds
    ("en_tai_warrior", -180, -310, 42, 7),
    ("en_tai_destroyer", -290, -320, 42, 7),
    ("abyss_knight", -110, -370, 42, 7),
    ("metin_forest", -210, -330, 22, 2),
    ("metin_dragon", -350, -220, 24, 3),
    ("metin_eternal", -260, -370, 24, 2),

    # North-East & Central-North
    ("en_tai_warrior", 150, -290, 42, 7),
    ("abyss_knight", 240, -170, 42, 7),
    ("en_tai_destroyer", 90, -360, 42, 7),
    ("metin_abyss", 210, -240, 24, 3),
    ("metin_titan", 150, -350, 24, 3),
    ("metin_chaos", 60, -260, 20, 2),

    # South & South-West Deep Wilds
    ("en_tai_warrior", -160, 290, 42, 7),
    ("en_tai_destroyer", -270, 320, 42, 7),
    ("abyss_knight", -90, 370, 42, 7),
    ("metin_forest", -220, 260, 24, 2),
    ("metin_void", -220, 340, 24, 3),
    ("metin_titan", -330, 340, 24, 2),

    # South-East & East Outer Ring
    ("en_tai_destroyer", 210, 310, 42, 7),
    ("abyss_knight", 340, 220, 42, 8),
    ("abyss_knight", 310, 40, 42, 7),
    ("metin_chaos", 260, 140, 22, 2),
    ("metin_abyss", 330, 260, 24, 3),
    ("metin_void", 180, 340, 24, 2),
    ("metin_dragon", 380, 30, 24, 2),
    ("metin_eternal", 415, 310, 24, 3),

    # 15. Lv.200-300 External 3D Asset Mobs & World Bosses across the outer map!
    ("void_skeleton", 290, 290, 44, 7),
    ("void_skeleton", -290, -240, 44, 7),
    ("lich_mage", -160, 355, 44, 7),
    ("lich_mage", 200, -295, 44, 7),
    ("shadow_reaper", -370, 120, 44, 7),
    ("shadow_reaper", 370, -10, 44, 7),
    ("titan_golem", 110, 370, 44, 6),
    ("titan_golem", -340, -340, 44, 6),
    ("eternal_dragon", 420, 350, 8, 1),
    ("eternal_dragon", -390, -370, 8, 1),
    ("lucifer", 0, -345, 6, 1),            # 😈 LUCIFER (Lv.300 World Boss) — Kuzey Cehennem Zirvesi!
]

MERC_TEMPLATES = {
    "footman":    {"name": "Piyade Muhafız", "cost": 400,  "maxHp": 1650, "atk": 115, "def": 36, "speed": 7.4, "range": 3.2,  "atkCd": 1.10, "ranged": False},
    "knight":     {"name": "Ağır Şövalye",   "cost": 950,  "maxHp": 3400, "atk": 175, "def": 72, "speed": 6.6, "range": 3.5,  "atkCd": 1.30, "ranged": False},
    "berserker":  {"name": "Vahşi Baltacı",  "cost": 1300, "maxHp": 2400, "atk": 275, "def": 44, "speed": 8.0, "range": 3.6,  "atkCd": 1.05, "ranged": False},
    "battlemage": {"name": "Savaş Büyücüsü", "cost": 1500, "maxHp": 1850, "atk": 245, "def": 30, "speed": 7.1, "range": 11.5, "atkCd": 1.45, "ranged": True},
}

SHINSOO_TAVERN_SEATS = [
    (14.3, 10.0, 0.0), (14.3, 12.0, 3.14), (14.3, 15.6, 0.0), (14.3, 17.6, 3.14),
    (11.3, 9.8, 0.0),  (11.3, 11.8, 3.14), (11.3, 15.8, 0.0), (11.3, 17.8, 3.14),
    (17.8, 11.7, 1.57), (17.8, 15.9, 1.57),
]
JINNO_TAVERN_SEATS = [
    (389.3, -365.0, 0.0), (389.3, -363.0, 3.14), (389.3, -359.4, 0.0), (389.3, -357.4, 3.14),
    (386.3, -365.2, 0.0), (386.3, -363.2, 3.14), (386.3, -359.2, 0.0), (386.3, -357.2, 3.14),
    (392.8, -363.3, 1.57), (392.8, -359.1, 1.57),
]
BATTLEFIELD_X, BATTLEFIELD_Z = 188.0, -188.0


def empire_faction(emp_id: str) -> str:
    return "jinno" if emp_id == "jinno" else "shinsoo"


def load_saves():
    if SAVES_FILE.exists():
        try:
            return json.loads(SAVES_FILE.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def write_saves(data):
    try:
        SAVES_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception:
        pass


class WebSocketClient:
    def __init__(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter, cid: str):
        self.reader = reader
        self.writer = writer
        self.id = cid
        self.closed = False
        self.player = None
        self.send_lock = asyncio.Lock()

    async def send_json(self, obj: dict):
        if self.closed:
            return
        try:
            payload = json.dumps(obj, separators=(",", ":")).encode("utf-8")
            frame = self._encode_frame(payload)
            async with self.send_lock:
                self.writer.write(frame)
                await self.writer.drain()
        except Exception:
            self.closed = True

    @staticmethod
    def _encode_frame(payload: bytes, opcode: int = 0x1) -> bytes:
        length = len(payload)
        header = bytearray([0x80 | opcode])
        if length < 126:
            header.append(length)
        elif length < 65536:
            header.append(126)
            header.extend(struct.pack("!H", length))
        else:
            header.append(127)
            header.extend(struct.pack("!Q", length))
        return bytes(header) + payload

    async def recv_message(self):
        """Read a single RFC 6455 WebSocket text message."""
        chunks = bytearray()
        while True:
            head = await self.reader.readexactly(2)
            b1, b2 = head[0], head[1]
            fin = (b1 & 0x80) != 0
            opcode = b1 & 0x0F
            masked = (b2 & 0x80) != 0
            length = b2 & 0x7F

            if length == 126:
                length = struct.unpack("!H", await self.reader.readexactly(2))[0]
            elif length == 127:
                length = struct.unpack("!Q", await self.reader.readexactly(8))[0]

            mask_key = await self.reader.readexactly(4) if masked else b""
            data = await self.reader.readexactly(length)
            if masked:
                data = bytes(b ^ mask_key[i & 3] for i, b in enumerate(data))

            if opcode == 0x8:  # Close
                self.closed = True
                return None
            if opcode == 0x9:  # Ping -> Pong
                async with self.send_lock:
                    self.writer.write(self._encode_frame(data, opcode=0xA))
                    await self.writer.drain()
                continue
            if opcode == 0xA:  # Pong
                continue

            chunks.extend(data)
            if fin:
                return chunks.decode("utf-8", errors="ignore")


class GameWorld:
    def __init__(self):
        self.clients: dict[str, WebSocketClient] = {}
        self.mobs: dict[str, dict] = {}
        self.drops: dict[str, dict] = {}
        self.trades: dict[str, dict] = {}
        self.next_trade_id = 1
        self.mercs: dict[str, dict] = {}
        self.war = {
            "active": False,
            "ready": {"shinsoo": False, "jinno": False},
            "startedAt": 0.0,
        }
        self.saves = load_saves()
        self.next_mob_id = 1
        self.next_drop_id = 1
        self.next_merc_id = 1
        self.next_client_id = 1
        self.last_save_time = time.time()
        self._init_spawns()

    def _init_spawns(self):
        for mob_type, cx, cz, spread, count in SPAWN_ZONES:
            for _ in range(count):
                angle = random.uniform(0, math.tau)
                dist = random.uniform(0, spread)
                x = cx + math.cos(angle) * dist
                z = cz + math.sin(angle) * dist
                self._spawn_mob(mob_type, x, z, temporary=False)

    def _spawn_mob(self, mob_type: str, x: float, z: float, temporary: bool = False):
        tpl = MOB_TEMPLATES[mob_type]
        mid = f"m{self.next_mob_id}"
        self.next_mob_id += 1
        mob = {
            "id": mid,
            "type": mob_type,
            "name": tpl["name"],
            "level": tpl["level"],
            "x": round(x, 2),
            "z": round(z, 2),
            "homeX": round(x, 2),
            "homeZ": round(z, 2),
            "rot": random.uniform(0, math.tau),
            "hp": tpl["maxHp"],
            "maxHp": tpl["maxHp"],
            "stagger": tpl.get("maxStagger", 0),
            "maxStagger": tpl.get("maxStagger", 0),
            "stunUntil": 0.0,
            "alive": True,
            "respawnAt": 0.0,
            "targetId": None,
            "lastAtk": 0.0,
            "state": "idle",
            "isBoss": tpl.get("isBoss", False),
            "isMetin": tpl.get("isMetin", False),
            "temporary": temporary,
            "wavesTriggered": [],
            "telegraph": None,
            "telegraphEnd": 0.0,
            "telegraphCd": 0.0,
            "shellUntil": 0.0,
            "specialCd": 0.0,
            "phasesTriggered": [],
            "damageMap": {},
        }
        self.mobs[mid] = mob
        return mob

    async def broadcast(self, msg: dict, exclude_id: str = None):
        dead = []
        for cid, client in list(self.clients.items()):
            if cid == exclude_id:
                continue
            if client.closed:
                dead.append(cid)
            else:
                await client.send_json(msg)
        for cid in dead:
            self.remove_client(cid)

    def remove_client(self, cid: str):
        client = self.clients.pop(cid, None)
        # Cancel any active trade involving this player
        for tid, tr in list(self.trades.items()):
            if tr["a"] == cid or tr["b"] == cid:
                self.trades.pop(tid, None)
                other_id = tr["b"] if tr["a"] == cid else tr["a"]
                other = self.clients.get(other_id)
                if other and not other.closed:
                    asyncio.create_task(other.send_json({"t": "trade_cancelled", "reason": "Karşı taraf oyundan ayrıldı."}))
        if client and client.player:
            self.save_player(client.player)
            asyncio.create_task(self.broadcast({"t": "player_leave", "id": cid}))

    def _merge_save_dict(self, existing: dict | None, incoming: dict, force_replace: bool = False) -> dict:
        if force_replace or not isinstance(existing, dict) or existing.get("cls") != incoming.get("cls"):
            return dict(incoming)
        # Never let a lightweight join/move snapshot erase rich inventory/equip/yang/stats/quests!
        merged = dict(existing)
        is_rich = isinstance(incoming.get("inventory"), list) and isinstance(incoming.get("equip"), dict)
        for k, v in incoming.items():
            if not is_rich and k in ("inventory", "equip", "stats", "statPoints", "yang", "exp", "questIdx", "questProgress", "questCompletedAll") and k in existing:
                continue
            if not is_rich and k == "level" and isinstance(existing.get("level"), int) and isinstance(v, int) and v < existing["level"]:
                continue
            merged[k] = v
        return merged

    def save_player(self, pdata: dict, force_replace: bool = False):
        if not isinstance(pdata, dict):
            return
        name = pdata.get("name")
        if name:
            nkey = name.lower()
            merged_s = self._merge_save_dict(self.saves.get(nkey), pdata, force_replace=force_replace)
            self.saves[nkey] = merged_s
            write_saves(self.saves)
        acct_key = pdata.get("account")
        if acct_key and acct_key in ACCOUNTS:
            merged_a = self._merge_save_dict(ACCOUNTS[acct_key].get("character"), pdata, force_replace=force_replace)
            ACCOUNTS[acct_key]["character"] = merged_a
            write_accounts(ACCOUNTS)

    async def handle_message(self, client: WebSocketClient, raw: str):
        try:
            msg = json.loads(raw)
        except Exception:
            return
        mtype = msg.get("t")

        if mtype == "join":
            token = msg.get("token", "")
            acct_key = SESSIONS.get(token)
            name = str(msg.get("name", "Kahraman"))[:18].strip() or "Kahraman"
            # Kick any stale/ghost duplicate connection for the same character or account!
            for old_cid, old_c in list(self.clients.items()):
                if old_cid == client.id or not old_c.player:
                    continue
                same_name = str(old_c.player.get("name", "")).lower() == name.lower()
                same_acct = bool(acct_key) and old_c.player.get("account") == acct_key
                if same_name or same_acct:
                    self.clients.pop(old_cid, None)
                    old_c.closed = True
                    try:
                        old_c.writer.close()
                    except Exception:
                        pass
                    await self.broadcast({"t": "player_leave", "id": old_cid})
            cls = msg.get("cls", "warrior")
            if cls not in ("warrior", "ninja", "sura", "shaman"):
                cls = "warrior"
            empire = empire_faction(msg.get("empire", "shinsoo"))
            # PERMANENT KINGDOM LOCK: Once an account picks Red (shinsoo) or Blue (jinno), it can NEVER change!
            if acct_key and acct_key in ACCOUNTS:
                if ACCOUNTS[acct_key].get("lockedEmpire") in ("shinsoo", "jinno"):
                    empire = ACCOUNTS[acct_key]["lockedEmpire"]
                else:
                    ACCOUNTS[acct_key]["lockedEmpire"] = empire
                    write_accounts(ACCOUNTS)

            saved = None
            if acct_key and acct_key in ACCOUNTS and ACCOUNTS[acct_key].get("character"):
                saved = ACCOUNTS[acct_key]["character"]
            elif msg.get("useSave", True):
                saved = self.saves.get(name.lower())

            fac = empire_faction(empire)
            base_x, base_z = (375.0, -375.0) if fac == "jinno" else (0.0, 0.0)
            if saved and saved.get("cls") == cls and msg.get("useSave", True):
                pdata = dict(saved)
                pdata["id"] = client.id
                pdata["account"] = acct_key
                pdata["empire"] = empire
                # Keep exact saved coordinates so F5 / reconnect spawns you right where you left off!
                sx = saved.get("x")
                sz = saved.get("z")
                pdata["x"] = round(float(sx), 2) if isinstance(sx, (int, float)) else round(base_x + random.uniform(-4.5, 4.5), 2)
                pdata["z"] = round(float(sz), 2) if isinstance(sz, (int, float)) else round(base_z + random.uniform(7.5, 10.5), 2)
                pdata["rot"] = float(pdata.get("rot", 0.0))
                pdata["anim"] = pdata.get("anim", "idle")
                pdata["hp"] = int(pdata.get("maxHp", 320))
                pdata["maxHp"] = int(pdata.get("maxHp", 320))
                pdata["mounted"] = False
                pdata["pvp"] = False
                pdata["aura"] = None
            else:
                pdata = {
                    "id": client.id,
                    "account": acct_key,
                    "name": name,
                    "cls": cls,
                    "empire": empire,
                    "level": 1,
                    "x": round(base_x + random.uniform(-4.5, 4.5), 2),
                    "z": round(base_z + random.uniform(7.5, 10.5), 2),
                    "rot": 0.0,
                    "hp": 320,
                    "maxHp": 320,
                    "mp": 180,
                    "maxMp": 180,
                    "weaponPlus": 0,
                    "mounted": False,
                    "anim": "idle",
                    "aura": None,
                }
            client.player = pdata
            if acct_key and not (saved and saved.get("cls") == cls and msg.get("useSave", True)):
                self.save_player(pdata, force_replace=(not msg.get("useSave", True)))
            # Send full world snapshot to new player
            await client.send_json({
                "t": "welcome",
                "id": client.id,
                "player": pdata,
                "players": [c.player for c in self.clients.values() if c.player and c.id != client.id],
                "mobs": [self._mob_net(m) for m in self.mobs.values() if m["alive"]],
                "mercs": [self._merc_net(mc) for mc in self.mercs.values() if mc["alive"]],
                "war": self._war_net(),
                "drops": list(self.drops.values()),
                "serverTime": time.time(),
            })
            await self.broadcast({"t": "player_join", "player": pdata}, exclude_id=client.id)
            await self.broadcast({
                "t": "chat", "sys": True,
                "text": f"⚔️ {name} ({cls.upper()}) dünyaya katıldı!"
            })

        elif mtype == "move" and client.player:
            p = client.player
            p["x"] = round(float(msg.get("x", p["x"])), 2)
            p["z"] = round(float(msg.get("z", p["z"])), 2)
            p["rot"] = round(float(msg.get("rot", p["rot"])), 2)
            p["anim"] = msg.get("anim", "idle")
            p["hp"] = int(msg.get("hp", p["hp"]))
            p["maxHp"] = int(msg.get("maxHp", p["maxHp"]))
            p["level"] = int(msg.get("level", p["level"]))
            p["weaponPlus"] = int(msg.get("weaponPlus", p.get("weaponPlus", 0)))
            p["mounted"] = bool(msg.get("mounted", False))
            p["aura"] = msg.get("aura", None)
            p["pvp"] = bool(msg.get("pvp", False))

        elif mtype == "save_profile" and client.player:
            prof = msg.get("profile")
            if isinstance(prof, dict):
                prof["id"] = client.id
                if client.player.get("account"):
                    prof["account"] = client.player["account"]
                # Keep client.player in sync so remove_client() NEVER overwrites with stale Level 1 data!
                client.player.update(prof)
                self.save_player(client.player)

        elif mtype == "skill_vfx" and client.player:
            await self.broadcast({
                "t": "skill_vfx",
                "pid": client.id,
                "cls": client.player["cls"],
                "skill": msg.get("skill"),
                "x": msg.get("x"),
                "z": msg.get("z"),
                "tx": msg.get("tx"),
                "tz": msg.get("tz"),
                "rot": msg.get("rot", 0),
            }, exclude_id=client.id)

        elif mtype == "hit_mob" and client.player:
            await self._handle_hit_mob(client, msg)

        elif mtype == "hit_player" and client.player:
            target_id = msg.get("targetId")
            target = self.clients.get(target_id)
            if not target or not target.player or target.id == client.id:
                return
            ap, tp = client.player, target.player
            same_empire = empire_faction(ap.get("empire", "shinsoo")) == empire_faction(tp.get("empire", "shinsoo"))
            # Ayni krallikta bile Free PvP aciksa VS atilabilir!
            if same_empire and not (ap.get("pvp") or tp.get("pvp")):
                return
            # Kale / Köy Ortası Güvenli Bölge (14m — merkezde hasar yenmez!)
            in_safe_a = math.hypot(ap["x"], ap["z"]) < 14.0 or math.hypot(ap["x"] - 375.0, ap["z"] + 375.0) < 14.0
            in_safe_t = math.hypot(tp["x"], tp["z"]) < 14.0 or math.hypot(tp["x"] - 375.0, tp["z"] + 375.0) < 14.0
            if in_safe_a or in_safe_t:
                return
            if not (self.war["active"] or ap.get("pvp") or tp.get("pvp") or not same_empire):
                return
            if tp.get("hp", 0) <= 0:
                return
            dmg = max(1, min(int(msg.get("dmg", 10)), 2500000))
            crit = bool(msg.get("crit", False))
            stun_sec = min(6.0, max(0.0, float(msg.get("stunSec", 0.0))))
            await target.send_json({
                "t": "pvp_damaged",
                "dmg": dmg,
                "crit": crit,
                "stunSec": stun_sec,
                "attackerId": client.id,
                "attackerName": ap["name"],
            })
            await self.broadcast({
                "t": "pvp_hit_fx",
                "targetId": target.id,
                "attackerId": client.id,
                "dmg": dmg,
                "crit": crit,
            })

        elif mtype == "pvp_killed" and client.player:
            killer = self.clients.get(msg.get("killerId"))
            if killer and killer.player:
                await killer.send_json({"t": "pvp_kill_reward", "victimName": client.player["name"], "yang": 500})
                await self.broadcast({
                    "t": "chat", "sys": True,
                    "text": f"⚔️ [PvP] {killer.player['name']}, {client.player['name']} oyuncusunu düelloda yendi! (+500 Yang)"
                })

        elif mtype == "lure_mobs" and client.player:
            # Cesaret Pelerini! Pulls nearby non-metin mobs to player
            px, pz = client.player["x"], client.player["z"]
            radius = float(msg.get("radius", 34.0))
            pulled = 0
            for m in self.mobs.values():
                if not m["alive"] or m["isMetin"]:
                    continue
                if math.hypot(m["x"] - px, m["z"] - pz) <= radius:
                    m["targetId"] = client.id
                    m["state"] = "chase"
                    pulled += 1
            await self.broadcast({
                "t": "lure_fx", "pid": client.id, "x": px, "z": pz, "count": pulled
            })

        elif mtype == "pickup_drop" and client.player:
            did = msg.get("id")
            drop = self.drops.pop(did, None)
            if drop:
                await client.send_json({"t": "drop_granted", "drop": drop})
                await self.broadcast({"t": "drop_removed", "id": did})

        elif mtype == "chat" and client.player:
            text = str(msg.get("text", ""))[:180].strip()
            if text:
                await self.broadcast({
                    "t": "chat",
                    "pid": client.id,
                    "name": client.player["name"],
                    "empire": client.player.get("empire", "shinsoo"),
                    "text": text,
                })

        elif mtype == "announce" and client.player:
            text = str(msg.get("text", ""))[:200].strip()
            if text:
                await self.broadcast({"t": "chat", "sys": True, "text": text})

        elif mtype == "hire_merc" and client.player:
            await self._handle_hire_merc(client, msg)

        elif mtype == "toggle_war_ready" and client.player:
            await self._handle_toggle_war_ready(client)

        elif mtype == "hit_merc" and client.player:
            await self._handle_hit_merc(client, msg)

        elif mtype == "trade_request" and client.player:
            await self._handle_trade_request(client, msg)
        elif mtype == "trade_accept_invite" and client.player:
            await self._handle_trade_accept_invite(client, msg)
        elif mtype == "trade_decline_invite" and client.player:
            await self._handle_trade_decline_invite(client, msg)
        elif mtype == "trade_update" and client.player:
            await self._handle_trade_update(client, msg)
        elif mtype == "trade_confirm" and client.player:
            await self._handle_trade_confirm(client, msg)
        elif mtype == "trade_cancel" and client.player:
            await self._handle_trade_cancel(client, msg)

    async def _handle_hit_mob(self, client: WebSocketClient, msg: dict):
        mid = msg.get("mobId")
        mob = self.mobs.get(mid)
        if not mob or not mob["alive"]:
            return
        now = time.time()
        dmg = max(1, min(int(msg.get("dmg", 10)), 2500000))
        stagger_dmg = max(0, int(msg.get("stagger", 6)))
        is_crit = bool(msg.get("crit", False))
        knockback = float(msg.get("kb", 0.0))
        stun_sec = min(6.0, max(0.0, float(msg.get("stunSec", 0.0))))
        if stun_sec > 0:
            mob["stunUntil"] = max(mob["stunUntil"], now + stun_sec)
            mob["telegraph"] = None

        # Anti-powerleveling: hitting a mob 20+ levels higher deals 50% reduced damage!
        p_lvl_hit = int(client.player.get("level", 1)) if client.player else 1
        if mob["level"] >= p_lvl_hit + 20:
            dmg = max(1, int(dmg * 0.50))

        # Dev Çöl Kaplumbağası Shell Shield (80% damage reduction!)
        if mob.get("shellUntil", 0.0) > now:
            dmg = max(1, int(dmg * 0.20))

        # Bonus damage while staggered!
        if mob["stunUntil"] > now:
            dmg = int(dmg * 1.45)

        mob["hp"] = max(0, mob["hp"] - dmg)
        mob["damageMap"][client.id] = mob["damageMap"].get(client.id, 0) + dmg

        if not mob["isMetin"]:
            mob["targetId"] = client.id
            if knockback > 0 and not mob["isBoss"]:
                dx = mob["x"] - client.player["x"]
                dz = mob["z"] - client.player["z"]
                d = math.hypot(dx, dz) or 1.0
                mob["x"] = round(mob["x"] + (dx / d) * knockback, 2)
                mob["z"] = round(mob["z"] + (dz / d) * knockback, 2)

        # Stagger bar check (Bosses & Metin Stones)
        stagger_broken = False
        if mob["maxStagger"] > 0 and mob["stunUntil"] <= now:
            mob["stagger"] = max(0, mob["stagger"] - stagger_dmg)
            if mob["stagger"] <= 0:
                mob["stunUntil"] = now + 4.0
                mob["stagger"] = mob["maxStagger"]
                mob["telegraph"] = None
                stagger_broken = True

        # Metin Stone Wave Spawns at 75%, 50%, 25% HP (and ALWAYS spawns a wave even on a 1-shot kill!)
        if mob["isMetin"]:
            tpl = MOB_TEMPLATES[mob["type"]]
            pct = mob["hp"] / mob["maxHp"]
            for threshold in (0.75, 0.50, 0.25):
                if pct <= threshold and threshold not in mob["wavesTriggered"]:
                    mob["wavesTriggered"].append(threshold)
                    for i in range(tpl.get("waveCount", 3)):
                        ang = random.uniform(0, math.tau)
                        sx = mob["x"] + math.cos(ang) * 4.5
                        sz = mob["z"] + math.sin(ang) * 4.5
                        wm = self._spawn_mob(tpl["waveMob"], sx, sz, temporary=True)
                        wm["targetId"] = client.id
                        await self.broadcast({"t": "mob_spawn", "mob": self._mob_net(wm)})
                    await self.broadcast({
                        "t": "metin_wave", "mobId": mid, "x": mob["x"], "z": mob["z"]
                    })
                    if mob["hp"] <= 0:
                        break

        # Boss Phase Mechanics (Lv.43-50 Bosses)
        if mob["isBoss"] and mob["hp"] > 0:
            pct = mob["hp"] / mob["maxHp"]
            phases = mob.setdefault("phasesTriggered", [])
            if mob["type"] == "desert_tortoise":
                for th in (0.65, 0.30):
                    if pct <= th and th not in phases:
                        phases.append(th)
                        mob["shellUntil"] = now + 5.5
                        await self.broadcast({
                            "t": "announce",
                            "text": "🐢 [BOSS] Dev Çöl Kaplumbağası kabuğuna çekildi! (5.5sn boyunca %80 hasar azaltma)"
                        })
            elif mob["type"] == "yellow_tiger" and pct <= 0.50 and 0.50 not in phases:
                phases.append(0.50)
                for _ in range(3):
                    ang = random.uniform(0, math.tau)
                    wm = self._spawn_mob("white_tiger", mob["x"] + math.cos(ang) * 5.0, mob["z"] + math.sin(ang) * 5.0, temporary=True)
                    wm["targetId"] = client.id
                    await self.broadcast({"t": "mob_spawn", "mob": self._mob_net(wm)})
                await self.broadcast({
                    "t": "announce",
                    "text": "🐯 [BOSS] Sarı Kaplan Hayaleti 3 Hayalet Kaplan çağırdı!"
                })
            elif mob["type"] == "blue_dragon" and pct <= 0.40 and 0.40 not in phases:
                phases.append(0.40)
                for _ in range(2):
                    ang = random.uniform(0, math.tau)
                    wm = self._spawn_mob("polar_bear", mob["x"] + math.cos(ang) * 6.0, mob["z"] + math.sin(ang) * 6.0, temporary=True)
                    wm["targetId"] = client.id
                    await self.broadcast({"t": "mob_spawn", "mob": self._mob_net(wm)})
                await self.broadcast({
                    "t": "announce",
                    "text": "🐉 [WORLD BOSS] Beran-Setaou öfkelendi! Mavi Alev Nefesi hızlandı ve muhafız çağırdı!"
                })
            elif mob["type"] == "baroness":
                for th in (0.60, 0.25):
                    if pct <= th and th not in phases:
                        phases.append(th)
                        for _ in range(3):
                            ang = random.uniform(0, math.tau)
                            wm = self._spawn_mob("spider_guard", mob["x"] + math.cos(ang) * 5.0, mob["z"] + math.sin(ang) * 5.0, temporary=True)
                            wm["targetId"] = client.id
                            await self.broadcast({"t": "mob_spawn", "mob": self._mob_net(wm)})
                        await self.broadcast({"t": "announce", "text": "🕷️ [BOSS] Örümcek Barones zehirli örümcek sürüsü çağırdı!"})
            elif mob["type"] == "general_yonghan" and pct <= 0.50 and 0.50 not in phases:
                phases.append(0.50)
                for mt in ("setaou_soldier", "setaou_soldier", "setaou_mage"):
                    ang = random.uniform(0, math.tau)
                    wm = self._spawn_mob(mt, mob["x"] + math.cos(ang) * 5.5, mob["z"] + math.sin(ang) * 5.5, temporary=True)
                    wm["targetId"] = client.id
                    await self.broadcast({"t": "mob_spawn", "mob": self._mob_net(wm)})
                await self.broadcast({"t": "announce", "text": "⚔️ [BOSS] General Yonghan Setaou muhafızlarını çağırdı!"})
            elif mob["type"] == "razador" and pct <= 0.50 and 0.50 not in phases:
                phases.append(0.50)
                mob["shellUntil"] = now + 4.5
                for _ in range(2):
                    ang = random.uniform(0, math.tau)
                    wm = self._spawn_mob("lava_golem", mob["x"] + math.cos(ang) * 6.0, mob["z"] + math.sin(ang) * 6.0, temporary=True)
                    wm["targetId"] = client.id
                    await self.broadcast({"t": "mob_spawn", "mob": self._mob_net(wm)})
                await self.broadcast({"t": "announce", "text": "🔥 [BOSS] Razadör cehennem zırhı açtı ve 2 Lav Golemi çağırdı!"})
            elif mob["type"] == "jotun_thrym":
                for th in (0.60, 0.30):
                    if pct <= th and th not in phases:
                        phases.append(th)
                        mob["hp"] = min(mob["maxHp"], mob["hp"] + int(mob["maxHp"] * 0.08))
                        for _ in range(2):
                            ang = random.uniform(0, math.tau)
                            wm = self._spawn_mob("en_tai_warrior", mob["x"] + math.cos(ang) * 6.0, mob["z"] + math.sin(ang) * 6.0, temporary=True)
                            wm["targetId"] = client.id
                            await self.broadcast({"t": "mob_spawn", "mob": self._mob_net(wm)})
                        await self.broadcast({"t": "announce", "text": "🌿 [BOSS] Jotun Thrym orman lanetiyle can yeniledi ve En-Tai savaşçıları çağırdı!"})
            elif mob["type"] == "alastor":
                for th in (0.70, 0.40, 0.15):
                    if pct <= th and th not in phases:
                        phases.append(th)
                        mob["shellUntil"] = now + 4.0
                        for _ in range(2):
                            ang = random.uniform(0, math.tau)
                            wm = self._spawn_mob("abyss_knight", mob["x"] + math.cos(ang) * 7.0, mob["z"] + math.sin(ang) * 7.0, temporary=True)
                            wm["targetId"] = client.id
                            await self.broadcast({"t": "mob_spawn", "mob": self._mob_net(wm)})
                        await self.broadcast({"t": "announce", "text": f"🐉 [Lv.200 WORLD BOSS] Alastor %{int(th*100)} fazına girdi! Kalkan açtı ve Uçurum Şövalyeleri çağırdı!"})
            elif mob["type"] == "lucifer":
                for th in (0.75, 0.50, 0.25, 0.10):
                    if pct <= th and th not in phases:
                        phases.append(th)
                        if th == 0.75:
                            for mt in ("void_skeleton", "void_skeleton", "void_skeleton", "lich_mage"):
                                ang = random.uniform(0, math.tau)
                                wm = self._spawn_mob(mt, mob["x"] + math.cos(ang) * 6.5, mob["z"] + math.sin(ang) * 6.5, temporary=True)
                                wm["targetId"] = client.id
                                await self.broadcast({"t": "mob_spawn", "mob": self._mob_net(wm)})
                            await self.broadcast({"t": "announce", "text": "😈 [Lv.300 LUCIFER] %75! Cehennem ordusunu çağırdı!"})
                        elif th == 0.50:
                            mob["shellUntil"] = now + 5.0
                            mob["hp"] = min(mob["maxHp"], mob["hp"] + int(mob["maxHp"] * 0.06))
                            for _ in range(2):
                                ang = random.uniform(0, math.tau)
                                wm = self._spawn_mob("shadow_reaper", mob["x"] + math.cos(ang) * 6.5, mob["z"] + math.sin(ang) * 6.5, temporary=True)
                                wm["targetId"] = client.id
                                await self.broadcast({"t": "mob_spawn", "mob": self._mob_net(wm)})
                            await self.broadcast({"t": "announce", "text": "🔥 [Lv.300 LUCIFER] %50! Düşmüş Melek Kalkanı açtı (5sn %80 hasar azaltma) ve Gölge Suikastçıları çağırdı!"})
                        elif th == 0.25:
                            for _ in range(2):
                                ang = random.uniform(0, math.tau)
                                wm = self._spawn_mob("titan_golem", mob["x"] + math.cos(ang) * 7.5, mob["z"] + math.sin(ang) * 7.5, temporary=True)
                                wm["targetId"] = client.id
                                await self.broadcast({"t": "mob_spawn", "mob": self._mob_net(wm)})
                            await self.broadcast({"t": "announce", "text": "⚡ [Lv.300 LUCIFER] %25! KIYAMET ÖFKESİ! Saldırı hızı arttı ve 2 Antik Titan Golemi çağırdı!"})
                        else:
                            mob["shellUntil"] = now + 4.0
                            await self.broadcast({"t": "announce", "text": "💀 [Lv.300 LUCIFER] %10! Son kıyamet kalkanı açıldı — bitirici darbeyi vurun!"})

        await self.broadcast({
            "t": "mob_hit",
            "mobId": mid,
            "hp": mob["hp"],
            "stagger": mob["stagger"],
            "stunned": mob["stunUntil"] > now,
            "staggerBroken": stagger_broken,
            "dmg": dmg,
            "crit": is_crit,
            "by": client.id,
        })

        if mob["hp"] <= 0:
            await self._kill_mob(mob, client)

    async def _kill_mob(self, mob: dict, killer: WebSocketClient):
        tpl = MOB_TEMPLATES[mob["type"]]
        mob["alive"] = False
        mob["targetId"] = None
        mob["telegraph"] = None
        respawn_sec = 45.0 if mob["isBoss"] else (35.0 if mob["isMetin"] else 14.0)
        mob["respawnAt"] = time.time() + respawn_sec

        # Distribute EXP & quest credit to all attackers
        # - NO EXP if attacker level > mob level
        # - Cap EXP relative to attacker's own level so killing high-level mobs never jumps 20+ levels at once!
        # - If mob is 20+ levels higher than attacker, apply 50% EXP nerf!
        mob_lvl = tpl.get("level", 1)
        for cid in list(mob["damageMap"].keys()):
            c = self.clients.get(cid)
            if c and not c.closed and c.player:
                p_lvl = int(c.player.get("level", 1))
                if p_lvl > mob_lvl:
                    exp_gain = 0
                else:
                    p_need = 120.0 * (1.30 ** max(0, p_lvl - 1))
                    max_share = 0.165 if mob["isBoss"] else (0.075 if mob["isMetin"] else 0.0363)
                    exp_gain = min(max(1, int(tpl["exp"] * 0.165)), max(1, int(p_need * max_share)))
                    if mob_lvl >= p_lvl + 20:
                        exp_gain = max(1, int(exp_gain * 0.50))
                await c.send_json({
                    "t": "mob_killed_reward",
                    "mobType": mob["type"],
                    "mobName": mob["name"],
                    "exp": exp_gain,
                    "isBoss": mob["isBoss"],
                    "isMetin": mob["isMetin"],
                })

        # NO Yang / normal drops if killer level > mob level — EXCEPT upgrade materials & Metin Stones!
        UPGRADE_MATS = {"wolf_claw", "bear_gall", "orc_tooth", "ice_crystal", "soul_stone"}
        killer_lvl = int(killer.player.get("level", 1)) if (killer and killer.player) else 1
        allow_full_drop = (killer_lvl <= mob_lvl) or bool(mob["isMetin"])
        if allow_full_drop:
            yang = random.randint(tpl["yangMin"], tpl["yangMax"])
            self._spawn_drop("yang", yang, mob["x"], mob["z"])
        # Dedicated high-level (Lv.50+) gear drops:
        # - 4% chance for Triton / high-tier Warrior sword
        # - 8% chance for level-appropriate armor / shield / helmet / inner accessories!
        if allow_full_drop and mob_lvl >= 50:
            if random.random() <= 0.08:
                if mob_lvl >= 280:
                    wep_drop = "eternal_blade"
                elif mob_lvl >= 240:
                    wep_drop = "titan_greatsword"
                elif mob_lvl >= 205:
                    wep_drop = "void_blade"
                elif mob_lvl >= 140 and random.random() < 0.45:
                    wep_drop = "runik_sword"
                else:
                    wep_drop = "triton_sword"
                ang = random.uniform(0, math.tau)
                dist = random.uniform(1.1, 2.5)
                self._spawn_drop(wep_drop, 1, mob["x"] + math.cos(ang) * dist, mob["z"] + math.sin(ang) * dist)
            if random.random() <= 0.08:
                if mob_lvl >= 280:
                    gear_pool = ["eternal_armor", "eternal_bracelet", "eternal_boots", "titan_armor", "titan_necklace", "titan_earring"]
                elif mob_lvl >= 240:
                    gear_pool = ["titan_armor", "titan_necklace", "titan_earring", "void_shield", "void_helm"]
                elif mob_lvl >= 205:
                    gear_pool = ["void_armor", "void_helm", "void_shield", "armor_4", "titan_kalkan"]
                elif mob_lvl >= 120:
                    gear_pool = [
                        "armor_4", "titan_kalkan", "usta_savasci_kask",
                        "ruh_kristali_kolye", "yakut_kupe", "ruh_kristali_bilezik",
                        "kirin_ayakkabi", "ates_kusu_cizme"
                    ]
                elif mob_lvl >= 80:
                    gear_pool = [
                        "armor_3", "titan_kalkan", "korku_maskesi", "usta_savasci_kask",
                        "mor_yakut_kolye", "cennetin_gozu_kupe", "cennetin_gozu_bilezik",
                        "kirin_ayakkabi", "anka_ayakkabi"
                    ]
                else:
                    gear_pool = [
                        "armor_2", "ejderha_tanrisi", "kaplan_kalkan", "aslan_agzi",
                        "korku_maskesi", "necklace_1", "earring_1",
                        "cennetin_gozu_bilezik", "anka_ayakkabi"
                    ]
                gear_drop = random.choice(gear_pool)
                ang = random.uniform(0, math.tau)
                dist = random.uniform(1.1, 2.5)
                self._spawn_drop(gear_drop, 1, mob["x"] + math.cos(ang) * dist, mob["z"] + math.sin(ang) * dist)

        max_items = 3 if (mob["isBoss"] or mob["isMetin"]) else 1
        dropped_items = 0
        for item_id, chance in tpl.get("drops", []):
            if dropped_items >= max_items:
                break
            is_mat = item_id in UPGRADE_MATS
            if item_id == "soul_stone" and killer_lvl > mob_lvl:
                continue
            if not allow_full_drop and not is_mat:
                continue
            eff_chance = 0.018 if item_id == "soul_stone" else (0.036 if is_mat else (chance * 0.02))
            if random.random() <= eff_chance:
                ang = random.uniform(0, math.tau)
                dist = random.uniform(1.1, 2.5)
                self._spawn_drop(item_id, 1, mob["x"] + math.cos(ang) * dist, mob["z"] + math.sin(ang) * dist)
                dropped_items += 1

        # Jackpot for ANY Boss with level >= killer level: ~10M Yang bonus + 2 of EVERY upgrade item!
        if mob["isBoss"] and mob_lvl >= killer_lvl:
            if mob["type"] != "lucifer":
                self._spawn_drop("yang", random.randint(9000000, 11500000), mob["x"] + 1.0, mob["z"] - 1.0)
            for mid in ("wolf_claw", "bear_gall", "orc_tooth", "ice_crystal", "soul_stone", "blessing_scroll", "magic_metal", "enchant_scroll"):
                ang = random.uniform(0, math.tau)
                dist = random.uniform(1.5, 4.0)
                self._spawn_drop(mid, 2, mob["x"] + math.cos(ang) * dist, mob["z"] + math.sin(ang) * dist)

        # Guarantee at least 1 item drop from every Metin Stone (even if one-shotted!), never soul_stone if lower-level!
        if mob["isMetin"] and dropped_items == 0 and tpl.get("drops"):
            pool = [d[0] for d in tpl["drops"] if not (d[0] == "soul_stone" and killer_lvl > mob_lvl)]
            if pool:
                guaranteed_id = random.choice(pool)
                ang = random.uniform(0, math.tau)
                dist = random.uniform(1.1, 2.5)
                self._spawn_drop(guaranteed_id, 1, mob["x"] + math.cos(ang) * dist, mob["z"] + math.sin(ang) * dist)

        await self.broadcast({
            "t": "mob_dead",
            "mobId": mob["id"],
            "mobType": mob["type"],
            "x": mob["x"],
            "z": mob["z"],
            "killerName": killer.player["name"] if killer.player else "Kahraman",
        })

        if mob["isBoss"] or mob["isMetin"]:
            kname = killer.player["name"] if killer.player else "Kahraman"
            await self.broadcast({
                "t": "chat", "sys": True,
                "text": f"🔥 {kname}, {mob['name']} yok etti!"
            })

        mob["damageMap"].clear()
        if mob["temporary"]:
            self.mobs.pop(mob["id"], None)

    def _spawn_drop(self, item_id: str, qty: int, x: float, z: float):
        did = f"d{self.next_drop_id}"
        self.next_drop_id += 1
        drop = {
            "id": did,
            "itemId": item_id,
            "qty": qty,
            "x": round(x, 2),
            "z": round(z, 2),
            "createdAt": time.time(),
        }
        self.drops[did] = drop
        asyncio.create_task(self.broadcast({"t": "drop_spawn", "drop": drop}))

    def _merc_net(self, mc: dict) -> dict:
        return {
            "id": mc["id"], "empire": mc["empire"], "unitType": mc["unitType"],
            "name": mc["name"], "ownerName": mc["ownerName"],
            "x": mc["x"], "z": mc["z"], "rot": round(mc["rot"], 2),
            "hp": mc["hp"], "maxHp": mc["maxHp"], "state": mc["state"],
        }

    def _war_net(self) -> dict:
        s_cnt = sum(1 for mc in self.mercs.values() if mc["alive"] and mc["empire"] == "shinsoo")
        j_cnt = sum(1 for mc in self.mercs.values() if mc["alive"] and mc["empire"] == "jinno")
        return {
            "active": self.war["active"],
            "ready": dict(self.war["ready"]),
            "counts": {"shinsoo": s_cnt, "jinno": j_cnt},
        }

    async def _handle_hire_merc(self, client: WebSocketClient, msg: dict):
        utype = msg.get("unitType", "footman")
        if utype not in MERC_TEMPLATES:
            return
        fac = empire_faction(client.player.get("empire", "shinsoo"))
        existing = [mc for mc in self.mercs.values() if mc["alive"] and mc["empire"] == fac]
        if len(existing) >= 20:
            await client.send_json({"t": "chat", "sys": True, "text": "⚠️ İmparatorluk ordusu en fazla 20 paralı asker alabilir!"})
            return
        tpl = MERC_TEMPLATES[utype]
        mid = f"mc{self.next_merc_id}"
        self.next_merc_id += 1

        # Half sit INSIDE the Base Tavern/Bar; the other half stand guard in courtyard!
        seats = SHINSOO_TAVERN_SEATS if fac == "shinsoo" else JINNO_TAVERN_SEATS
        used_seats = {mc.get("seatIdx") for mc in existing if mc.get("seatIdx") is not None}
        free_seats = [i for i in range(len(seats)) if i not in used_seats]
        put_in_tavern = (len(free_seats) > 0) and (len(existing) % 2 == 0)

        if put_in_tavern:
            sidx = free_seats[0]
            hx, hz, hrot = seats[sidx]
            init_state = "tavern_sit"
            in_tavern = True
        else:
            sidx = None
            bx, bz = (0.0, 0.0) if fac == "shinsoo" else (375.0, -375.0)
            idx_c = len(existing)
            ang = (idx_c * 0.72) + (0.4 if fac == "shinsoo" else 3.5)
            rad = 9.0 + (idx_c % 3) * 2.8
            hx = round(bx + math.cos(ang) * rad, 2)
            hz = round(bz + math.sin(ang) * rad, 2)
            hrot = math.atan2(bx - hx, bz - hz)
            init_state = "idle"
            in_tavern = False

        side_off = -12.0 if fac == "shinsoo" else 12.0
        row = len(existing) % 5 - 2
        col = len(existing) // 5
        bf_x = BATTLEFIELD_X + side_off - (col * 3.0 if fac == "shinsoo" else -col * 3.0) + row * 2.2
        bf_z = BATTLEFIELD_Z - side_off + (col * 3.0 if fac == "shinsoo" else -col * 3.0) + row * 2.2

        owner_lvl = max(1, int(client.player.get("level", 1)))
        lvl_mult = max(1.0, owner_lvl * 0.5) * 10.0
        scaled_hp = int(tpl["maxHp"] * lvl_mult)
        scaled_atk = int(tpl["atk"] * lvl_mult)
        scaled_def = int(tpl["def"] * (1.0 + (owner_lvl - 1) * 0.15) * 10.0)

        mc = {
            "id": mid,
            "empire": fac,
            "unitType": utype,
            "name": f"{tpl['name']} (Lv.{owner_lvl})",
            "level": owner_lvl,
            "ownerId": client.id,
            "ownerName": client.player["name"],
            "x": hx, "z": hz, "rot": hrot,
            "homeX": hx, "homeZ": hz, "homeRot": hrot,
            "bfX": round(bf_x, 2), "bfZ": round(bf_z, 2),
            "hp": scaled_hp, "maxHp": scaled_hp,
            "atk": scaled_atk, "def": scaled_def,
            "alive": True,
            "state": "march" if self.war["active"] else init_state,
            "inTavern": in_tavern,
            "seatIdx": sidx,
            "exitStage": in_tavern and self.war["active"],
            "lastAtk": 0.0,
        }
        self.mercs[mid] = mc
        await self.broadcast({"t": "merc_spawn", "merc": self._merc_net(mc), "war": self._war_net()})

    # ------------------------------------------------------------------
    # Classic Metin2 Player-to-Player Trade System (Ticaret)
    # ------------------------------------------------------------------
    def _find_player_trade(self, cid: str):
        for tr in self.trades.values():
            if tr["a"] == cid or tr["b"] == cid:
                return tr
        return None

    async def _send_trade_sync(self, tr: dict, event_type: str = "trade_sync"):
        ca = self.clients.get(tr["a"])
        cb = self.clients.get(tr["b"])
        if not ca or not cb or ca.closed or cb.closed:
            self.trades.pop(tr["id"], None)
            return
        await ca.send_json({
            "t": event_type,
            "tradeId": tr["id"],
            "partnerId": cb.id,
            "partnerName": cb.player["name"],
            "myOffer": tr["offers"][ca.id],
            "partnerOffer": tr["offers"][cb.id],
        })
        await cb.send_json({
            "t": event_type,
            "tradeId": tr["id"],
            "partnerId": ca.id,
            "partnerName": ca.player["name"],
            "myOffer": tr["offers"][cb.id],
            "partnerOffer": tr["offers"][ca.id],
        })

    async def _handle_trade_request(self, client: WebSocketClient, msg: dict):
        tid = msg.get("targetId")
        target = self.clients.get(tid)
        if not target or not target.player or target.id == client.id:
            return
        if self._find_player_trade(client.id) or self._find_player_trade(target.id):
            await client.send_json({"t": "chat", "sys": True, "text": "⚠️ Oyuncu şu an başka bir ticarette!"})
            return
        await target.send_json({
            "t": "trade_invite",
            "fromId": client.id,
            "fromName": client.player["name"],
        })
        await client.send_json({"t": "chat", "sys": True, "text": f"🤝 {target.player['name']} adlı oyuncuya ticaret isteği gönderildi."})

    async def _handle_trade_accept_invite(self, client: WebSocketClient, msg: dict):
        fid = msg.get("fromId")
        initiator = self.clients.get(fid)
        if not initiator or not initiator.player or initiator.closed:
            return
        if self._find_player_trade(client.id) or self._find_player_trade(initiator.id):
            return
        tr_id = f"tr{self.next_trade_id}"
        self.next_trade_id += 1
        tr = {
            "id": tr_id,
            "a": initiator.id,
            "b": client.id,
            "offers": {
                initiator.id: {"items": [], "yang": 0, "accepted": False},
                client.id: {"items": [], "yang": 0, "accepted": False},
            },
        }
        self.trades[tr_id] = tr
        await self._send_trade_sync(tr, "trade_open")

    async def _handle_trade_decline_invite(self, client: WebSocketClient, msg: dict):
        initiator = self.clients.get(msg.get("fromId"))
        if initiator and not initiator.closed:
            await initiator.send_json({"t": "chat", "sys": True, "text": f"❌ {client.player['name']} ticaret isteğini reddetti."})

    async def _handle_trade_update(self, client: WebSocketClient, msg: dict):
        tr = self.trades.get(msg.get("tradeId"))
        if not tr or client.id not in tr["offers"]:
            return
        raw_items = msg.get("items") or []
        clean_items = []
        seen_uids = set()
        for it in raw_items[:12]:
            if isinstance(it, dict) and it.get("uid") and it.get("id") and it["uid"] not in seen_uids:
                seen_uids.add(it["uid"])
                clean_items.append({
                    "uid": str(it["uid"]),
                    "id": str(it["id"]),
                    "plus": int(it.get("plus", 0)),
                    "qty": max(1, int(it.get("qty", 1))),
                    "bonuses": list(it.get("bonuses") or []),
                })
        yang = max(0, int(msg.get("yang", 0)))
        tr["offers"][client.id]["items"] = clean_items
        tr["offers"][client.id]["yang"] = yang
        # Metin2 anti-scam rule: any change resets BOTH accept locks!
        tr["offers"][tr["a"]]["accepted"] = False
        tr["offers"][tr["b"]]["accepted"] = False
        await self._send_trade_sync(tr, "trade_sync")

    async def _handle_trade_confirm(self, client: WebSocketClient, msg: dict):
        tr = self.trades.get(msg.get("tradeId"))
        if not tr or client.id not in tr["offers"]:
            return
        tr["offers"][client.id]["accepted"] = True
        oa = tr["offers"][tr["a"]]
        ob = tr["offers"][tr["b"]]
        if oa["accepted"] and ob["accepted"]:
            self.trades.pop(tr["id"], None)
            ca = self.clients.get(tr["a"])
            cb = self.clients.get(tr["b"])
            if ca and cb and not ca.closed and not cb.closed:
                await ca.send_json({
                    "t": "trade_complete",
                    "partnerName": cb.player["name"],
                    "giveItems": oa["items"],
                    "giveYang": oa["yang"],
                    "receiveItems": ob["items"],
                    "receiveYang": ob["yang"],
                })
                await cb.send_json({
                    "t": "trade_complete",
                    "partnerName": ca.player["name"],
                    "giveItems": ob["items"],
                    "giveYang": ob["yang"],
                    "receiveItems": oa["items"],
                    "receiveYang": oa["yang"],
                })
        else:
            await self._send_trade_sync(tr, "trade_sync")

    async def _handle_trade_cancel(self, client: WebSocketClient, msg: dict):
        tr = self.trades.pop(msg.get("tradeId"), None) or self._find_player_trade(client.id)
        if not tr:
            return
        self.trades.pop(tr["id"], None)
        for cid in (tr["a"], tr["b"]):
            c = self.clients.get(cid)
            if c and not c.closed:
                await c.send_json({
                    "t": "trade_cancelled",
                    "reason": f"{client.player['name']} ticareti iptal etti."
                })
        loc_txt = "Han/Barda yerini aldı" if (in_tavern and not self.war["active"]) else ("cepheye koşuyor!" if self.war["active"] else "kale avlusunda nöbete geçti")
        await self.broadcast({
            "t": "chat", "sys": True,
            "text": f"🛡️ [{fac.upper()}] {client.player['name']}, {tpl['name']} kiraladı ({loc_txt})."
        })

    async def _handle_toggle_war_ready(self, client: WebSocketClient):
        fac = empire_faction(client.player.get("empire", "shinsoo"))
        if self.war["active"]:
            await client.send_json({"t": "chat", "sys": True, "text": "⚔️ Savaş şu an devam ediyor! Ordular Kanlı Savaş Meydanı'nda çarpışıyor."})
            return
        self.war["ready"][fac] = not self.war["ready"][fac]
        state_lbl = "ONAYLADI ✅" if self.war["ready"][fac] else "ONAYI GERİ ÇEKTİ"
        await self.broadcast({
            "t": "chat", "sys": True,
            "text": f"📯 [{fac.upper()}] {client.player['name']} Büyük İmparatorluk Savaşı için {state_lbl}!"
        })
        if self.war["ready"]["shinsoo"] and self.war["ready"]["jinno"]:
            self.war["active"] = True
            self.war["startedAt"] = time.time()
            for mc in self.mercs.values():
                if not mc["alive"]:
                    continue
                if mc.get("inTavern"):
                    mc["exitStage"] = True
                mc["state"] = "march"
            await self.broadcast({"t": "war_start", "war": self._war_net()})
            await self.broadcast({
                "t": "chat", "sys": True,
                "text": "🔥⚔️ BÜYÜK İMPARATORLUK SAVAŞI BAŞLADI! İki tarafın orduları Kanlı Savaş Meydanı'na (188, -188) hücum ediyor!"
            })
        else:
            await self.broadcast({"t": "war_state", "war": self._war_net()})

    async def _handle_hit_merc(self, client: WebSocketClient, msg: dict):
        mid = msg.get("mercId")
        mc = self.mercs.get(mid)
        if not mc or not mc["alive"]:
            return
        attacker_fac = empire_faction(client.player.get("empire", "shinsoo"))
        if attacker_fac == mc["empire"]:
            return
        dmg = max(1, min(int(msg.get("dmg", 10)), 20000))
        is_crit = bool(msg.get("crit", False))
        mc["hp"] = max(0, mc["hp"] - dmg)
        await self.broadcast({
            "t": "merc_hit", "mercId": mid, "hp": mc["hp"],
            "dmg": dmg, "crit": is_crit, "by": client.id,
        })
        if mc["hp"] <= 0:
            mc["alive"] = False
            await self.broadcast({"t": "merc_dead", "mercId": mid, "x": mc["x"], "z": mc["z"], "war": self._war_net()})
            await client.send_json({"t": "pvp_kill_reward", "victimName": mc["name"], "yang": 180})

    async def _tick_mercs(self, now: float, dt: float):
        if not self.mercs or not self.war["active"]:
            return
        alive_mercs = [mc for mc in self.mercs.values() if mc["alive"]]
        s_alive = [mc for mc in alive_mercs if mc["empire"] == "shinsoo"]
        j_alive = [mc for mc in alive_mercs if mc["empire"] == "jinno"]
        if (now - self.war["startedAt"] > 12.0) and (len(s_alive) == 0 or len(j_alive) == 0) and (len(s_alive) + len(j_alive) > 0):
            winner = "SHINSOO (Kırmızı)" if len(s_alive) > 0 else "JINNO (Mavi)"
            self.war["active"] = False
            self.war["ready"] = {"shinsoo": False, "jinno": False}
            for mc in alive_mercs:
                mc["x"], mc["z"], mc["rot"] = mc["homeX"], mc["homeZ"], mc["homeRot"]
                mc["hp"] = mc["maxHp"]
                mc["state"] = "tavern_sit" if mc.get("inTavern") else "idle"
                mc["exitStage"] = False
            await self.broadcast({"t": "war_end", "winner": winner, "war": self._war_net()})
            await self.broadcast({"t": "chat", "sys": True, "text": f"🏆 SAVAŞ BİTTİ! Kazanan İmparatorluk: {winner}! Hayatta kalan askerler üsse döndü."})
            return

        for mc in alive_mercs:
            if not mc["alive"]:
                continue
            tpl = MERC_TEMPLATES[mc["unitType"]]
            if mc.get("exitStage"):
                door_x, door_z = (7.0, 13.8) if mc["empire"] == "shinsoo" else (382.0, -361.2)
                dx, dz = door_x - mc["x"], door_z - mc["z"]
                d = math.hypot(dx, dz)
                if d < 1.2:
                    mc["exitStage"] = False
                else:
                    mc["state"] = "march"
                    mc["rot"] = math.atan2(dx, dz)
                    step = tpl["speed"] * dt
                    mc["x"] = round(mc["x"] + (dx / d) * step, 2)
                    mc["z"] = round(mc["z"] + (dz / d) * step, 2)
                continue

            target_merc = None
            best_md = 44.0
            for other in alive_mercs:
                if not other["alive"] or other["empire"] == mc["empire"]:
                    continue
                d = math.hypot(other["x"] - mc["x"], other["z"] - mc["z"])
                if d < best_md:
                    best_md = d
                    target_merc = other

            target_player = None
            if not target_merc:
                best_pd = 24.0
                for c in self.clients.values():
                    if not c.player or c.player.get("hp", 0) <= 0:
                        continue
                    if empire_faction(c.player.get("empire", "shinsoo")) == mc["empire"]:
                        continue
                    px, pz = c.player["x"], c.player["z"]
                    if math.hypot(px, pz) < 28 or math.hypot(px - 375.0, pz + 375.0) < 28:
                        continue
                    d = math.hypot(px - mc["x"], pz - mc["z"])
                    if d < best_pd:
                        best_pd = d
                        target_player = c

            if target_merc:
                dx, dz = target_merc["x"] - mc["x"], target_merc["z"] - mc["z"]
                d = math.hypot(dx, dz) or 0.01
                mc["rot"] = math.atan2(dx, dz)
                if d > tpl["range"]:
                    mc["state"] = "chase"
                    step = min(d - tpl["range"] + 0.2, tpl["speed"] * dt)
                    mc["x"] = round(mc["x"] + (dx / d) * step, 2)
                    mc["z"] = round(mc["z"] + (dz / d) * step, 2)
                else:
                    mc["state"] = "attack"
                    if now - mc["lastAtk"] >= tpl["atkCd"]:
                        mc["lastAtk"] = now
                        etpl = MERC_TEMPLATES[target_merc["unitType"]]
                        mc_atk = mc.get("atk", tpl["atk"])
                        et_def = target_merc.get("def", etpl["def"])
                        dmg = max(18, int((mc_atk - et_def * 0.45) * random.uniform(0.88, 1.15)))
                        target_merc["hp"] = max(0, target_merc["hp"] - dmg)
                        await self.broadcast({
                            "t": "merc_attack", "mercId": mc["id"],
                            "sx": mc["x"], "sz": mc["z"], "tx": target_merc["x"], "tz": target_merc["z"],
                            "ranged": tpl["ranged"], "empire": mc["empire"],
                            "targetMercId": target_merc["id"], "targetHp": target_merc["hp"], "dmg": dmg,
                        })
                        if target_merc["hp"] <= 0:
                            target_merc["alive"] = False
                            await self.broadcast({
                                "t": "merc_dead", "mercId": target_merc["id"],
                                "x": target_merc["x"], "z": target_merc["z"], "war": self._war_net(),
                            })
            elif target_player:
                px, pz = target_player.player["x"], target_player.player["z"]
                dx, dz = px - mc["x"], pz - mc["z"]
                d = math.hypot(dx, dz) or 0.01
                mc["rot"] = math.atan2(dx, dz)
                if d > tpl["range"]:
                    mc["state"] = "chase"
                    step = min(d - tpl["range"] + 0.2, tpl["speed"] * dt)
                    mc["x"] = round(mc["x"] + (dx / d) * step, 2)
                    mc["z"] = round(mc["z"] + (dz / d) * step, 2)
                else:
                    mc["state"] = "attack"
                    if now - mc["lastAtk"] >= tpl["atkCd"]:
                        mc["lastAtk"] = now
                        mc_atk = mc.get("atk", tpl["atk"])
                        await target_player.send_json({
                            "t": "player_hurt", "dmg": int(mc_atk * 0.72),
                            "mobId": mc["id"], "mobName": f"[{mc['empire'].upper()}] {mc['name']}", "isTelegraph": False,
                        })
                        await self.broadcast({
                            "t": "merc_attack", "mercId": mc["id"],
                            "sx": mc["x"], "sz": mc["z"], "tx": px, "tz": pz,
                            "ranged": tpl["ranged"], "empire": mc["empire"],
                        })
            else:
                dx, dz = mc["bfX"] - mc["x"], mc["bfZ"] - mc["z"]
                d = math.hypot(dx, dz)
                if d > 2.2:
                    mc["state"] = "march"
                    mc["rot"] = math.atan2(dx, dz)
                    step = min(d, tpl["speed"] * dt)
                    mc["x"] = round(mc["x"] + (dx / d) * step, 2)
                    mc["z"] = round(mc["z"] + (dz / d) * step, 2)
                else:
                    mc["state"] = "idle"
                    mc["rot"] = math.atan2(BATTLEFIELD_X - mc["x"], BATTLEFIELD_Z - mc["z"])

    @staticmethod
    def _mob_net(m: dict) -> dict:
        return {
            "id": m["id"], "type": m["type"], "name": m["name"], "level": m["level"],
            "x": m["x"], "z": m["z"], "rot": round(m["rot"], 2),
            "hp": m["hp"], "maxHp": m["maxHp"],
            "stagger": m["stagger"], "maxStagger": m["maxStagger"],
            "state": m["state"], "isBoss": m["isBoss"], "isMetin": m["isMetin"],
            "stunned": m["stunUntil"] > time.time(),
        }

    async def tick_loop(self):
        """20 Hz server simulation loop for AI, boss telegraphs, respawns, and state sync."""
        dt = 0.05
        sync_counter = 0
        while True:
            t0 = time.time()
            try:
                await self._step(t0, dt)
                await self._tick_mercs(t0, dt)
                sync_counter += 1
                if sync_counter >= 2:  # 10 Hz compact state broadcast
                    sync_counter = 0
                    if self.clients:
                        await self._broadcast_snapshot()
            except Exception as exc:
                print(f"[Tick Error] {exc}")
            elapsed = time.time() - t0
            await asyncio.sleep(max(0.01, dt - elapsed))

    async def _step(self, now: float, dt: float):
        # Expire old drops after 60s
        for did in [k for k, v in self.drops.items() if now - v["createdAt"] > 60]:
            self.drops.pop(did, None)
            await self.broadcast({"t": "drop_removed", "id": did})

        active_players = [c for c in self.clients.values() if c.player and c.player.get("hp", 0) > 0]

        for m in list(self.mobs.values()):
            tpl = MOB_TEMPLATES[m["type"]]
            if not m["alive"]:
                if not m["temporary"] and now >= m["respawnAt"]:
                    m["alive"] = True
                    m["hp"] = m["maxHp"]
                    m["stagger"] = m["maxStagger"]
                    m["x"] = m["homeX"]
                    m["z"] = m["homeZ"]
                    m["wavesTriggered"] = []
                    m["state"] = "idle"
                    await self.broadcast({"t": "mob_spawn", "mob": self._mob_net(m)})
                    if m["isBoss"]:
                        await self.broadcast({
                            "t": "chat", "sys": True,
                            "text": f"💀 [BOSS] {m['name']} yeniden ortaya çıktı!"
                        })
                continue

            if m["isMetin"]:
                continue

            # Stunned (stagger broken)
            if m["stunUntil"] > now:
                m["state"] = "stunned"
                continue

            # Resolve pending Lost Ark Boss Telegraph AoE
            if m["telegraph"]:
                if now >= m["telegraphEnd"]:
                    tg = m["telegraph"]
                    m["telegraph"] = None
                    # Check players inside AoE (NEVER damage players in Village Safe Zone!)
                    for c in active_players:
                        px, pz = c.player["x"], c.player["z"]
                        if math.hypot(px, pz) < 28.0:
                            continue
                        hit = False
                        if tg["shape"] == "circle":
                            if math.hypot(px - tg["x"], pz - tg["z"]) <= tg["radius"]:
                                hit = True
                        elif tg["shape"] == "ring":
                            dist = math.hypot(px - tg["x"], pz - tg["z"])
                            if tg["inner"] <= dist <= tg["radius"]:
                                hit = True
                        elif tg["shape"] == "cone":
                            dx, dz = px - tg["x"], pz - tg["z"]
                            dist = math.hypot(dx, dz)
                            if dist <= tg["radius"]:
                                ang = math.atan2(dx, dz)
                                diff = abs((ang - tg["rot"] + math.pi) % math.tau - math.pi)
                                if diff <= tg["angle"] * 0.5:
                                    hit = True
                        if hit:
                            await c.send_json({
                                "t": "player_damaged",
                                "dmg": int(tpl["atk"] * 2.1),
                                "mobId": m["id"],
                                "mobName": m["name"],
                                "isTelegraph": True,
                            })
                    await self.broadcast({"t": "telegraph_boom", "mobId": m["id"], "tg": tg})
                continue

            # Target acquisition & STRICT Village Safe-Zone Check (radius 28.0 around 0,0)
            target_client = self.clients.get(m["targetId"]) if m["targetId"] else None
            if target_client:
                tp = target_client.player
                if (not tp or tp.get("hp", 0) <= 0
                        or math.hypot(tp["x"], tp["z"]) < 28.0
                        or math.hypot(m["x"] - m["homeX"], m["z"] - m["homeZ"]) > 40.0):
                    m["targetId"] = None
                    target_client = None

            # Passive mobs: NO automatic proximity aggro! Mobs ONLY attack when hit (or lured with Cesaret Pelerini).

            if target_client:
                tp = target_client.player
                dx = tp["x"] - m["x"]
                dz = tp["z"] - m["z"]
                dist = math.hypot(dx, dz)
                m["rot"] = math.atan2(dx, dz)

                # Boss Special Signature Mechanics (Desert Tortoise Teleport, Yonghan Charge, Jotun Leap, Lucifer Shadow Blink!)
                if m["type"] in ("desert_tortoise", "general_yonghan", "jotun_thrym", "lucifer") and now >= m.get("specialCd", 0.0) and dist <= 32.0:
                    m["specialCd"] = now + (13.0 if m["type"] == "lucifer" else (17.0 if m["type"] == "desert_tortoise" else 14.5))
                    ang = random.uniform(0, math.tau)
                    tx = tp["x"] + math.cos(ang) * 3.2
                    tz = tp["z"] + math.sin(ang) * 3.2
                    if math.hypot(tx, tz) > 29.0:
                        m["x"] = round(tx, 2)
                        m["z"] = round(tz, 2)
                    if m["type"] == "lucifer":
                        tg = {"shape": "circle", "x": m["x"], "z": m["z"], "radius": 9.2, "duration": 1.35}
                        msg_txt = "😈 [Lv.300 LUCIFER] Karanlık boyuttan yanına ışınlandı! Cehennem Patlamasından kaç!"
                    elif m["type"] == "desert_tortoise":
                        tg = {"shape": "circle", "x": m["x"], "z": m["z"], "radius": 7.0, "duration": 1.45}
                        msg_txt = "🌪️ [BOSS] Dev Çöl Kaplumbağası kum fırtınasıyla ışınlandı! Kaçın!"
                    elif m["type"] == "general_yonghan":
                        tg = {"shape": "cone", "x": m["x"], "z": m["z"], "rot": m["rot"], "radius": 10.5, "angle": 1.25, "duration": 1.25}
                        msg_txt = "⚡ [BOSS] General Yonghan yıldırım hücumu yaptı!"
                    else:
                        tg = {"shape": "ring", "x": m["x"], "z": m["z"], "inner": 3.5, "radius": 13.8, "duration": 1.55}
                        msg_txt = "💥 [BOSS] Jotun Thrym deprem sıçrayışı yaptı! İçeri veya dışarı kaçın!"
                    m["telegraph"] = tg
                    m["telegraphEnd"] = now + tg["duration"]
                    m["telegraphCd"] = now + (4.5 if m["type"] == "lucifer" else 6.0)
                    m["state"] = "cast"
                    await self.broadcast({"t": "announce", "text": msg_txt})
                    await self.broadcast({"t": "telegraph_start", "mobId": m["id"], "tg": tg})
                    continue

                # Elite High-Level Mob Mini-Telegraph Slams!
                if (not m["isBoss"]) and m["type"] in ("lava_golem", "en_tai_destroyer", "abyss_knight") and now >= m["telegraphCd"] and dist <= 10.0:
                    m["telegraphCd"] = now + 11.0
                    tg = {"shape": "circle", "x": tp["x"], "z": tp["z"], "radius": 4.2, "duration": 1.45}
                    m["telegraph"] = tg
                    m["telegraphEnd"] = now + 1.45
                    m["state"] = "cast"
                    await self.broadcast({"t": "telegraph_start", "mobId": m["id"], "tg": tg})
                    continue

                # Boss special Lost Ark Telegraph Attack!
                if m["isBoss"] and now >= m["telegraphCd"] and dist <= 17.0:
                    is_enraged = (m["type"] in ("blue_dragon", "alastor", "lucifer") and m["hp"] <= m["maxHp"] * 0.40)
                    if m["type"] == "yellow_tiger":
                        m["telegraphCd"] = now + 5.5
                        shape = random.choice(["cone", "circle"])
                        duration = 1.30
                    elif m["type"] in ("desert_tortoise", "baroness"):
                        m["telegraphCd"] = now + 6.5
                        shape = random.choice(["ring", "circle"])
                        duration = 1.60
                    elif m["type"] in ("blue_dragon", "alastor", "razador", "jotun_thrym", "lucifer"):
                        m["telegraphCd"] = now + (3.8 if (m["type"] == "lucifer" and is_enraged) else (4.2 if is_enraged else 5.2 if m["type"] == "lucifer" else 6.0))
                        shape = random.choice(["cone", "ring", "circle"])
                        duration = 1.35 if is_enraged else 1.55
                    else:
                        m["telegraphCd"] = now + 7.2
                        shape = random.choice(["circle", "cone", "ring"])
                        duration = 1.60
                    if shape == "circle":
                        rad = 10.0 if m["type"] == "lucifer" else (9.5 if m["type"] in ("razador", "alastor") else (7.5 if m["type"] in ("desert_tortoise", "blue_dragon", "baroness") else 5.8))
                        tg = {"shape": "circle", "x": tp["x"], "z": tp["z"], "radius": rad, "duration": duration}
                    elif shape == "cone":
                        rad = 17.0 if m["type"] == "lucifer" else (15.5 if m["type"] == "alastor" else (13.5 if m["type"] in ("blue_dragon", "razador") else 9.8))
                        ang_w = 1.55 if m["type"] in ("alastor", "lucifer") else (1.45 if m["type"] == "blue_dragon" else 1.2)
                        tg = {"shape": "cone", "x": m["x"], "z": m["z"], "rot": m["rot"], "radius": rad, "angle": ang_w, "duration": duration}
                    else:
                        rad = 16.0 if m["type"] == "lucifer" else (14.5 if m["type"] in ("alastor", "razador", "jotun_thrym") else (12.2 if m["type"] in ("desert_tortoise", "blue_dragon") else 9.5))
                        tg = {"shape": "ring", "x": m["x"], "z": m["z"], "inner": 3.5, "radius": rad, "duration": duration}
                    m["telegraph"] = tg
                    m["telegraphEnd"] = now + duration
                    m["state"] = "cast"
                    await self.broadcast({"t": "telegraph_start", "mobId": m["id"], "tg": tg})
                    continue

                if dist > tpl["attackRange"]:
                    m["state"] = "chase"
                    step = tpl["speed"] * dt
                    nx = m["x"] + (dx / dist) * step
                    nz = m["z"] + (dz / dist) * step
                    # Soft mob-to-mob separation so monsters fan out instead of stacking!
                    for om in self.mobs.values():
                        if om["id"] == m["id"] or not om["alive"] or om["isMetin"]:
                            continue
                        sdx = nx - om["x"]
                        sdz = nz - om["z"]
                        sd = math.hypot(sdx, sdz)
                        if 0.01 < sd < 1.85:
                            push = (1.85 - sd) * 0.42
                            nx += (sdx / sd) * push
                            nz += (sdz / sd) * push
                    # Prevent entering village safe zone
                    if math.hypot(nx, nz) > 28.5:
                        m["x"] = round(nx, 2)
                        m["z"] = round(nz, 2)
                else:
                    m["state"] = "attack"
                    if now - m["lastAtk"] >= tpl["attackCd"] and math.hypot(tp["x"], tp["z"]) >= 28.0:
                        m["lastAtk"] = now
                        await target_client.send_json({
                            "t": "player_damaged",
                            "dmg": tpl["atk"],
                            "mobId": m["id"],
                            "mobName": m["name"],
                            "isTelegraph": False,
                        })
                        await self.broadcast({"t": "mob_attack", "mobId": m["id"], "targetId": target_client.id})
            else:
                # Return home smoothly
                dx = m["homeX"] - m["x"]
                dz = m["homeZ"] - m["z"]
                dist = math.hypot(dx, dz)
                if dist > 1.2:
                    m["state"] = "return"
                    m["rot"] = math.atan2(dx, dz)
                    step = tpl["speed"] * 0.85 * dt
                    m["x"] = round(m["x"] + (dx / dist) * step, 2)
                    m["z"] = round(m["z"] + (dz / dist) * step, 2)
                    if m["hp"] < m["maxHp"]:
                        m["hp"] = min(m["maxHp"], m["hp"] + int(m["maxHp"] * 0.04))
                else:
                    m["state"] = "idle"

    async def _broadcast_snapshot(self):
        players_snap = [
            {
                "id": c.id,
                "x": c.player.get("x", 0.0), "z": c.player.get("z", 0.0), "rot": c.player.get("rot", 0.0),
                "anim": c.player.get("anim", "idle"), "hp": c.player.get("hp", 100), "maxHp": c.player.get("maxHp", 100),
                "level": c.player.get("level", 1), "weaponPlus": c.player.get("weaponPlus", 0),
                "mounted": c.player.get("mounted", False), "aura": c.player.get("aura"),
                "pvp": c.player.get("pvp", False),
            }
            for c in self.clients.values() if c.player
        ]
        mobs_snap = [
            {
                "id": m["id"], "x": m["x"], "z": m["z"], "rot": round(m["rot"], 2),
                "hp": m["hp"], "stagger": m["stagger"], "state": m["state"],
                "stunned": m["stunUntil"] > time.time(),
            }
            for m in self.mobs.values() if m["alive"]
        ]
        mercs_snap = [
            {
                "id": mc["id"], "x": mc["x"], "z": mc["z"], "rot": round(mc["rot"], 2),
                "hp": mc["hp"], "state": mc["state"],
            }
            for mc in self.mercs.values() if mc["alive"]
        ]
        await self.broadcast({"t": "snap", "p": players_snap, "m": mobs_snap, "mc": mercs_snap})


world = GameWorld()


# ---------------------------------------------------------------------------
# HTTP + WebSocket Connection Handler
# ---------------------------------------------------------------------------
async def handle_connection(reader: asyncio.StreamReader, writer: asyncio.StreamWriter):
    try:
        request_line = await asyncio.wait_for(reader.readline(), timeout=10.0)
        if not request_line:
            writer.close()
            return
        parts = request_line.decode("utf-8", errors="ignore").strip().split(" ")
        if len(parts) < 2:
            writer.close()
            return
        method, raw_path = parts[0], parts[1]
        path = urllib.parse.urlsplit(raw_path).path

        headers = {}
        while True:
            line = await reader.readline()
            if not line or line in (b"\r\n", b"\n"):
                break
            decoded = line.decode("utf-8", errors="ignore").strip()
            if ":" in decoded:
                k, v = decoded.split(":", 1)
                headers[k.strip().lower()] = v.strip()

        # WebSocket Upgrade on /ws
        if path == "/ws" and headers.get("upgrade", "").lower() == "websocket":
            key = headers.get("sec-websocket-key", "")
            accept = base64.b64encode(hashlib.sha1((key + WS_MAGIC).encode()).digest()).decode()
            response = (
                "HTTP/1.1 101 Switching Protocols\r\n"
                "Upgrade: websocket\r\n"
                "Connection: Upgrade\r\n"
                f"Sec-WebSocket-Accept: {accept}\r\n\r\n"
            )
            writer.write(response.encode("utf-8"))
            await writer.drain()

            cid = f"p{world.next_client_id}"
            world.next_client_id += 1
            client = WebSocketClient(reader, writer, cid)
            world.clients[cid] = client
            try:
                while not client.closed:
                    raw = await client.recv_message()
                    if raw is None:
                        break
                    await world.handle_message(client, raw)
            except (asyncio.IncompleteReadError, ConnectionResetError, BrokenPipeError):
                pass
            finally:
                world.remove_client(cid)
                try:
                    writer.close()
                except Exception:
                    pass
            return

        # Account Auth REST API (/api/register, /api/login, /api/me)
        if path.startswith("/api/"):
            async def send_json_resp(status: int, obj: dict):
                body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
                reason = "OK" if status == 200 else "Bad Request"
                hdr = (
                    f"HTTP/1.1 {status} {reason}\r\n"
                    f"Content-Type: application/json; charset=utf-8\r\n"
                    f"Content-Length: {len(body)}\r\n"
                    f"Cache-Control: no-store\r\n"
                    f"Connection: close\r\n\r\n"
                ).encode("utf-8")
                writer.write(hdr + body)
                await writer.drain()
                writer.close()

            clen = int(headers.get("content-length", "0") or "0")
            raw_body = await reader.readexactly(min(clen, 65536)) if clen > 0 else b"{}"
            try:
                req = json.loads(raw_body.decode("utf-8", errors="ignore") or "{}")
            except Exception:
                req = {}

            if path == "/api/register" and method == "POST":
                username = str(req.get("username", "")).strip()
                password = str(req.get("password", ""))
                ukey = username.lower()
                if len(username) < 3 or len(username) > 20 or not username.replace("_", "").isalnum():
                    await send_json_resp(400, {"ok": False, "error": "Kullanıcı adı 3-20 karakter (harf/rakam) olmalı."})
                    return
                if len(password) < 4:
                    await send_json_resp(400, {"ok": False, "error": "Şifre en az 4 karakter olmalı."})
                    return
                if ukey in ACCOUNTS:
                    await send_json_resp(400, {"ok": False, "error": "Bu kullanıcı adı zaten kayıtlı!"})
                    return
                salt, pwhash = hash_password(password)
                ACCOUNTS[ukey] = {
                    "username": username,
                    "salt": salt,
                    "hash": pwhash,
                    "createdAt": time.time(),
                    "lockedEmpire": None,
                    "character": None,
                }
                write_accounts(ACCOUNTS)
                token = secrets.token_hex(24)
                SESSIONS[token] = ukey
                write_sessions(SESSIONS)
                await send_json_resp(200, {"ok": True, "token": token, "username": username, "lockedEmpire": None, "character": None})
                return

            if path == "/api/login" and method == "POST":
                username = str(req.get("username", "")).strip()
                password = str(req.get("password", ""))
                ukey = username.lower()
                acct = ACCOUNTS.get(ukey)
                if not acct:
                    await send_json_resp(400, {"ok": False, "error": "Kullanıcı bulunamadı! Önce Kayıt Ol."})
                    return
                _, check_hash = hash_password(password, acct["salt"])
                if check_hash != acct["hash"]:
                    await send_json_resp(400, {"ok": False, "error": "Şifre yanlış!"})
                    return
                token = secrets.token_hex(24)
                SESSIONS[token] = ukey
                write_sessions(SESSIONS)
                await send_json_resp(200, {
                    "ok": True,
                    "token": token,
                    "username": acct["username"],
                    "lockedEmpire": acct.get("lockedEmpire"),
                    "character": acct.get("character"),
                })
                return

            if path == "/api/save" and method == "POST":
                token = str(req.get("token", ""))
                prof = req.get("profile")
                ukey = SESSIONS.get(token)
                if not ukey or ukey not in ACCOUNTS or not isinstance(prof, dict):
                    await send_json_resp(400, {"ok": False, "error": "Geçersiz kayıt isteği."})
                    return
                prof["account"] = ukey
                if ACCOUNTS[ukey].get("lockedEmpire") in ("shinsoo", "jinno"):
                    prof["empire"] = ACCOUNTS[ukey]["lockedEmpire"]
                world.save_player(prof)
                for c in world.clients.values():
                    if c.player and c.player.get("account") == ukey:
                        c.player.update(prof)
                await send_json_resp(200, {"ok": True})
                return

            if path == "/api/me" and method == "POST":
                token = str(req.get("token", ""))
                ukey = SESSIONS.get(token)
                if not ukey or ukey not in ACCOUNTS:
                    await send_json_resp(400, {"ok": False, "error": "Oturum süresi doldu."})
                    return
                acct = ACCOUNTS[ukey]
                await send_json_resp(200, {
                    "ok": True,
                    "username": acct["username"],
                    "lockedEmpire": acct.get("lockedEmpire"),
                    "character": acct.get("character"),
                })
                return

            if path == "/api/lock_empire" and method == "POST":
                token = str(req.get("token", ""))
                ukey = SESSIONS.get(token)
                if not ukey or ukey not in ACCOUNTS:
                    await send_json_resp(400, {"ok": False, "error": "Oturum geçersiz."})
                    return
                acct = ACCOUNTS[ukey]
                if acct.get("lockedEmpire") in ("shinsoo", "jinno"):
                    await send_json_resp(200, {"ok": True, "lockedEmpire": acct["lockedEmpire"], "alreadyLocked": True})
                    return
                chosen = "jinno" if req.get("empire") == "jinno" else "shinsoo"
                acct["lockedEmpire"] = chosen
                if isinstance(acct.get("character"), dict):
                    acct["character"]["empire"] = chosen
                write_accounts(ACCOUNTS)
                await send_json_resp(200, {"ok": True, "lockedEmpire": chosen})
                return

            await send_json_resp(404, {"ok": False, "error": "Bilinmeyen API"})
            return

        # Static HTTP File Serving
        if method not in ("GET", "HEAD"):
            writer.write(b"HTTP/1.1 405 Method Not Allowed\r\nContent-Length: 0\r\n\r\n")
            await writer.drain()
            writer.close()
            return

        if path == "/":
            path = "/index.html"

        rel = path.lstrip("/")
        file_path = (PUBLIC_DIR / rel).resolve()
        if not str(file_path).startswith(str(PUBLIC_DIR)) or not file_path.is_file():
            body = b"404 Not Found"
            writer.write(
                b"HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\n"
                + f"Content-Length: {len(body)}\r\nConnection: close\r\n\r\n".encode()
                + body
            )
            await writer.drain()
            writer.close()
            return

        st = file_path.stat()
        etag = f'"{st.st_mtime_ns}-{st.st_size}"'
        ext = file_path.suffix.lower()
        is_heavy_asset = ext in (".glb", ".fbx", ".png", ".jpg", ".jpeg", ".webp", ".mp3", ".wav", ".ogg", ".woff2")
        cache_ctrl = "public, max-age=604800, immutable" if is_heavy_asset else "no-cache"

        if headers.get("if-none-match", "").strip() == etag:
            header = (
                f"HTTP/1.1 304 Not Modified\r\n"
                f"ETag: {etag}\r\n"
                f"Cache-Control: {cache_ctrl}\r\n"
                f"Connection: close\r\n\r\n"
            ).encode("utf-8")
            writer.write(header)
            await writer.drain()
            writer.close()
            return

        mime, _ = mimetypes.guess_type(str(file_path))
        if ext == ".js":
            mime = "application/javascript; charset=utf-8"
        elif ext == ".css":
            mime = "text/css; charset=utf-8"
        elif ext == ".html":
            mime = "text/html; charset=utf-8"
        elif ext == ".glb":
            mime = "model/gltf-binary"
        elif ext in (".jpg", ".jpeg"):
            mime = "image/jpeg"
        elif ext == ".png":
            mime = "image/png"
        mime = mime or "application/octet-stream"

        accept_enc = headers.get("accept-encoding", "")
        can_gzip = ("gzip" in accept_enc) and ext in (".js", ".css", ".html", ".json", ".glb", ".fbx")
        if can_gzip:
            cache_key = (str(file_path), st.st_mtime_ns)
            body = _GZIP_CACHE.get(cache_key)
            if body is None:
                body = gzip.compress(file_path.read_bytes(), compresslevel=5)
                _GZIP_CACHE[cache_key] = body
            enc_hdr = "Content-Encoding: gzip\r\nVary: Accept-Encoding\r\n"
        else:
            body = file_path.read_bytes()
            enc_hdr = ""

        header = (
            f"HTTP/1.1 200 OK\r\n"
            f"Content-Type: {mime}\r\n"
            f"{enc_hdr}"
            f"Content-Length: {len(body)}\r\n"
            f"ETag: {etag}\r\n"
            f"Cache-Control: {cache_ctrl}\r\n"
            f"Connection: close\r\n\r\n"
        ).encode("utf-8")
        writer.write(header)
        if method == "GET":
            writer.write(body)
        await writer.drain()
        writer.close()
    except Exception:
        try:
            writer.close()
        except Exception:
            pass


def get_lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


async def main():
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    server = await asyncio.start_server(handle_connection, HOST, PORT)
    lan_ip = get_lan_ip()
    print("=" * 58)
    print("  METIN2 ETERNAL — Lost Ark Edition Multiplayer Server")
    print(f"  Yerel Adres : http://localhost:{PORT}")
    print(f"  Ağ (LAN)    : http://{lan_ip}:{PORT}")
    print("=" * 58)
    asyncio.create_task(world.tick_loop())
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\nSunucu kapatıldı.")
