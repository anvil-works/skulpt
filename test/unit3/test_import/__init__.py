import sys
import unittest


class ImportTests(unittest.TestCase):

    """See the docstrings of the modules being imported for the purpose of the
    test."""

    def tearDown(self):
        """Make sure no modules pre-exist in sys.modules which are being used to
        test."""
        for key in list(sys.modules.keys()):
            if '.data' in key:
                del sys.modules[key]

    def test_direct(self):
        try:
            from .data.circular_imports import basic
        except ImportError:
            self.fail('circular import through relative imports failed')

    def test_indirect(self):
        try:
            from .data.circular_imports import indirect
        except ImportError:
            self.fail('relative import in module contributing to circular '
                      'import failed')

    def test_subpackage(self):
        try:
            from .data.circular_imports import subpackage
        except ImportError:
            self.fail('circular import involving a subpackage failed')

    def test_rebinding(self):
        try:
            from .data.circular_imports import rebinding as rebinding
        except ImportError:
            self.fail('circular import with rebinding of module attribute failed')
        from .data.circular_imports.subpkg import util
        self.assertIs(util.util, rebinding.util)

    def test_binding(self):
        try:
            from .data.circular_imports import binding
        except ImportError:
            self.fail('circular import with binding a submodule to a name failed')

    def test_crossreference1(self):
        from .data.circular_imports import use
        from .data.circular_imports import source

    def test_crossreference2(self):
        with self.assertRaises(AttributeError) as cm:
            from .data.circular_imports import source
        errmsg = str(cm.exception)
        self.assertIn('.data.circular_imports.source', errmsg)
        self.assertIn('spam', errmsg)
        self.assertIn('partially initialized module', errmsg)
        self.assertIn('circular import', errmsg)
        from .data import circular_imports
        self.assertFalse(hasattr(circular_imports, "source"))
        self.assertNotIn(circular_imports.__name__ + ".source", sys.modules)

    def test_circular_from_import(self):
        with self.assertRaises(ImportError) as cm:
            from .data.circular_imports import from_cycle1
        self.assertIn(
            "partially initialized module ",
            str(cm.exception)
        )
        self.assertIn(".circular_imports.from_cycle1'", str(cm.exception))
        self.assertIn("(most likely due to a circular import)", str(cm.exception))

    def test_dotted_self_import_as_alias(self):
        import test_import.data.circular_imports.self_alias as child
        self.assertIs(child.self_reference, child)

    def test_blocked_child_is_not_an_export(self):
        name = "test_import.data.blocked"
        sys.modules[name] = None
        try:
            with self.assertRaises(ImportError):
                from test_import.data import blocked
        finally:
            del sys.modules[name]

    def test_relative_child_is_published_only_after_execution(self):
        from .data import circular_imports
        from .data.circular_imports import publishing
        self.assertIs(publishing.self_reference, publishing)
        self.assertFalse(publishing.visible_during_import)
        self.assertNotIn("circular import", publishing.parent_error)
        self.assertIs(circular_imports.publishing, publishing)

    def test_star_import_loads_child_named_in_all(self):
        from .data import star_reader
        from .data.star import child
        self.assertIs(star_reader.child, child)
        self.assertEqual(child.value, 42)

    def test_string_fromlist(self):
        # "child" requests five single-letter names. "*" expands __all__.
        name = "test_import.data.star"
        package = __import__(name, fromlist="child")
        self.assertIs(package, sys.modules[name])
        self.assertFalse(hasattr(package, "child"))
        self.assertEqual(__import__(name, fromlist="*").child.value, 42)

    def test_non_string_import_names(self):
        from .data import star
        from .data.star import child

        with self.assertRaises(TypeError):
            __import__(star.__name__, fromlist=[object()])

        # Packages look for child modules first. Plain modules go straight
        # to copying the exports into the importing namespace.
        for module in (star, child):
            module.__all__ = [123]
            with self.assertRaises(TypeError):
                exec("from " + module.__name__ + " import *")

    def test_package_path_from_getattr(self):
        from .data.dynamic_path import child
        self.assertEqual(child.value, 42)

    def test_import_from_non_module(self):
        # A module can replace its own entry in sys.modules.
        name = "test_import.data.replacement"
        sys.modules[name] = 42
        try:
            with self.assertRaises(ImportError):
                from test_import.data.replacement import missing
            with self.assertRaises(ImportError):
                exec("from test_import.data.replacement import *")
        finally:
            del sys.modules[name]

    # def test_unwritable_module(self):
    #     self.addCleanup(unload, "test.test_import.data.unwritable")
    #     self.addCleanup(unload, "test.test_import.data.unwritable.x")

    #     from .data.unwritable  import s unwritable
    #     with self.assertWarns(ImportWarning):
    #         from .data.unwritable import x

    #     self.assertNotEqual(type(unwritable), ModuleType)
    #     self.assertEqual(type(x), ModuleType)
    #     with self.assertRaises(AttributeError):
    #         unwritable.x = 42


if __name__ == '__main__':
    unittest.main()
