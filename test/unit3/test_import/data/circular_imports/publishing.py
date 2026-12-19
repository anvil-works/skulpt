import sys
from . import publishing as self_reference

parent = sys.modules[__package__]
visible_during_import = hasattr(parent, "publishing")
try:
    parent.unrelated
except AttributeError as error:
    parent_error = str(error)
