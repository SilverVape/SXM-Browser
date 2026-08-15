import pyflp
import sys
try:
    proj = pyflp.parse(sys.argv[1])
    print(proj.tempo)
except Exception as e:
    print(e)
