"""A startup script must not hide the gameplay core from cleanup tools."""
import sys
import tempfile
import unittest
from pathlib import Path

TOOLS = Path(__file__).resolve().parents[2] / 'tools'
sys.path.insert(0, str(TOOLS))
import codemap
import deadcode
import layers

class InlineScripts(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name).resolve()
        self.original = {m: m.ROOT for m in (codemap, deadcode, layers)}
        for module in self.original:
            module.ROOT = self.root
        (self.root / 'index.html').write_text(
            '<script>bootOnly();</script><script src="game.js"></script>'
            '<script type="application/json">{"note":"unused()"}</script>'
            '<script>installGame();used();</script>')
        (self.root / 'game.js').write_text(
            'function bootOnly(){return 1;} function used(){return 2;} '
            'function unused(){return 3;} '
            'function installGame(){target=function(){};} import("./module.mjs");')
        (self.root / 'module.mjs').write_text('export const value=1;')

    def tearDown(self):
        for module, root in self.original.items():
            module.ROOT = root
        self.temp.cleanup()

    def test_layers_walks_the_gameplay_installer(self):
        _, core, source = layers.load()
        self.assertIn('used();', core)
        self.assertEqual([event[1] for event in layers.walk(core, source)], ['target'])

    def test_deadcode_keeps_both_inline_consumers(self):
        path = self.root / 'game.js'
        removed = deadcode.remove_unreferenced([path])
        self.assertTrue(any('unused' in row for row in removed))
        self.assertIn('function bootOnly(', path.read_text())
        self.assertIn('function used(', path.read_text())
        self.assertIn('function installGame(', path.read_text())
        self.assertNotIn('function unused(', path.read_text())

    def test_core_match_preserves_edit_offsets_and_ignores_json(self):
        from htmlscripts import game_core_match, inline_source
        html = ('<script src="skip.js">outside();</script>'
                '<script type=application/json>{"note":"unused()"}</script>'
                '<script data-src="deferred">alsoInline();</script>'
                '<script>bootOnly();</script><script>installGame();used();</script>')
        match = game_core_match(html)
        self.assertEqual(html[match.start(1):match.end(1)], 'installGame();used();')
        source = inline_source(html)
        self.assertIn('bootOnly();', source)
        self.assertIn('alsoInline();', source)
        self.assertIn('used();', source)
        self.assertNotIn('unused()', source)
        self.assertNotIn('outside()', source)

    def test_codemap_lists_actual_installs_and_module_imports(self):
        _, core, _ = codemap.load()
        self.assertIn('used();', core)
        generated = codemap.build()
        self.assertIn('`installGame()`', generated)
        self.assertIn('`module.mjs`', generated)

if __name__ == '__main__':
    unittest.main()
