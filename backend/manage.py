#!/usr/bin/env python
import os
import sys

from django.core.management import execute_from_command_line

if __name__ == "__main__":
    if sys.argv[1:2] == ["test"]:
        os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings.test"
        if any(arg.startswith("--settings") for arg in sys.argv[2:]):
            sys.exit("Use config.settings.test and TEST_DATABASE_URL for test database selection.")
    else:
        os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.local")
    execute_from_command_line(sys.argv)
