import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

from server import GameWorld, MOB_TEMPLATES, kill_exp


class ExperienceTests(unittest.IsolatedAsyncioTestCase):
    async def test_each_attacker_receives_personal_reward(self):
        clients = {
            i: SimpleNamespace(closed=False, player={"level": level, "name": "Test"},
                               send_json=AsyncMock())
            for i, level in enumerate([1, 3, 33])
        }
        world = SimpleNamespace(clients=clients, _spawn_drop=Mock(), broadcast=AsyncMock())
        mob = dict(id=1, type="wolf", name="Wolf", x=0, z=0, isBoss=False,
                   isMetin=False, temporary=False, damageMap=dict.fromkeys(clients, 1))
        await GameWorld._kill_mob(world, mob, clients[1])
        for client, expected in zip(clients.values(), [14, 21, 0]):
            client.send_json.assert_awaited_once()
            reward = client.send_json.await_args.args[0]
            self.assertEqual(reward["t"], "mob_killed_reward")
            self.assertEqual(reward["exp"], expected)

    def test_reward_tiers_and_level_gap(self):
        self.assertEqual(kill_exp(1, MOB_TEMPLATES["metin_sorrow"]), 36)
        self.assertEqual(kill_exp(1, MOB_TEMPLATES["lykos"]), 87)
        self.assertEqual(kill_exp(1, MOB_TEMPLATES["dark_knight"]), 24)
        self.assertEqual(kill_exp(1, MOB_TEMPLATES["lucifer"]), 120)

    def test_bonus_grows_until_twenty_levels_above_player(self):
        for gap, expected in [(0, 12), (5, 15), (10, 18), (20, 24), (100, 24)]:
            self.assertEqual(kill_exp(1, {"level": 1 + gap}), expected)
        self.assertEqual(kill_exp(7, MOB_TEMPLATES["dog"]), 56)

    def test_non_boss_progression_has_no_dead_zones(self):
        for level in range(1, 301):
            need = round(120 * 1.30 ** (level - 1))
            rewards = [kill_exp(level, mob) for mob in MOB_TEMPLATES.values()
                       if not mob.get("isBoss")]
            self.assertGreaterEqual(max(rewards) / need, 0.0199, level)
