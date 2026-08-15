import sys
import json
import logging

# Disable pyflp's internal logging which might print warnings to stderr
logging.getLogger("pyflp").setLevel(logging.CRITICAL)

def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No file path provided", "bpm": None}))
        sys.exit(0)
        
    file_path = sys.argv[1]
    
    try:
        import pyflp
        # pyflp can sometimes fail with encoding errors on older FLP files
        proj = pyflp.parse(file_path)
        bpm = getattr(proj, 'tempo', None)
        print(json.dumps({"bpm": bpm}))
    except Exception as e:
        # Exit with 0 so Node.js child_process doesn't throw a giant exception
        # Truncate the error message because pyflp exceptions can contain the entire binary file contents
        err_str = str(e)
        if len(err_str) > 200:
            err_str = err_str[:200] + "... (truncated)"
        print(json.dumps({"error": err_str, "bpm": None}))
        sys.exit(0)

if __name__ == "__main__":
    main()
