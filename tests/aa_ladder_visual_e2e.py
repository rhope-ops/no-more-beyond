"""ONLY ON THIS PICTURE BRANCH, never to merge: the jobs of the difficulty test draw the ends of the ships in its place (tests/aa_blast_visual_e2e.py), in three parts for each run, so that the workflow stays as it is."""
import os

PARTS = {"ladder": ("new", "near", "spc uic asi mma"), "ladder-wide": ("plates", "seat near", "uic"), "ladder-hand": ("old", "near", "cng exu gfd jsn nmb")}


def main():
    part = PARTS.get(os.environ.get("PART", ""))
    if not part:
        print("[SKIP] pictures only")
        return
    os.environ["BLAST_RUNS"], os.environ["BLAST_VIEWS"], os.environ["BLAST_MAKERS"] = part
    import aa_blast_visual_e2e as blast
    blast.SETS["old"] = blast.SETS["new"]  # the same moments, for a fair comparison
    blast.main()


if __name__ == "__main__":
    main()
