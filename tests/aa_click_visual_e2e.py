"""ONLY ON THIS BRANCH, never to merge: some browser tests in the place of the whole list, which is too long for one job."""
import os
import signal

from part_runner import main

if __name__ == "__main__":
    main()
    os.kill(os.getppid(), signal.SIGTERM)  # the rest of the list does not run here
