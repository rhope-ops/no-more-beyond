"""ONLY ON THIS PICTURE BRANCH, never to merge: the jobs of the difficulty test draw the ends of the ships in its place (tests/aa_blast_visual_e2e.py), in four parts, so that the workflow stays as it is."""
import os

PARTS = {"ladder": ("near", "cng exu gfd jsn nmb spc uic asi mma"), "ladder-wide": ("seat", "cng exu gfd"), "ladder-hand": ("seat", "jsn nmb spc"), "ladder-cost": ("seat", "uic asi mma")}


def main():
    part = PARTS.get(os.environ.get("PART", ""))
    if not part:
        print("[SKIP] pictures only")
        return
    os.environ["BLAST_VIEWS"], os.environ["BLAST_MAKERS"] = part
    from aa_blast_visual_e2e import main as blast
    blast()


if __name__ == "__main__":
    main()
