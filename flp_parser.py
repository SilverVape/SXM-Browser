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
        plugins = set()
        try:
            for ch in getattr(proj, 'channels', []) or []:
                plug = getattr(ch, 'plugin', None)
                name = getattr(plug, 'name', None) or getattr(ch, 'internal_name', None)
                if name and isinstance(name, str) and name.strip():
                    plugins.add(name.strip())
        except Exception:
            pass
        try:
            for insert in getattr(proj, 'mixer', []) or []:
                for slot in insert or []:
                    plug = getattr(slot, 'plugin', None)
                    name = getattr(plug, 'name', None) or getattr(slot, 'internal_name', None)
                    if name and isinstance(name, str) and name.strip():
                        plugins.add(name.strip())
        except Exception:
            pass
        print(json.dumps({"bpm": bpm, "plugins": sorted(plugins)}))
    except Exception as e:
        # Exit with 0 so Node.js child_process doesn't throw a giant exception
        # Truncate the error message because pyflp exceptions can contain the entire binary file contents
        err_str = str(e)
        if len(err_str) > 200:
            err_str = err_str[:200] + "... (truncated)"
        print(json.dumps({"error": err_str, "bpm": None, "plugins": []}))
        sys.exit(0)

if __name__ == "__main__":
    main()
