from . import star


def __getattr__(name):
    if name == "__path__":
        return star.__path__
    raise AttributeError(name)
