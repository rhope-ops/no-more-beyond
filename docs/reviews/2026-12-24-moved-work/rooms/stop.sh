# stops my own renders only: python of the venv in S/dark
for p in $(pgrep -f 'dark/venv/bin/python'); do kill $p; done
