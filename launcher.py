import base64
import hashlib
import json
import os
import re
import secrets
import stat
import sys
import tempfile
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parent
GAME_DIR = Path(os.environ.get('USERPROFILE') or Path.home()) / 'AppData/LocalLow/Team Cherry'
GAMES = ('Hollow Knight Silksong', 'Hollow Knight')
SLOT_FILE = re.compile(r'user([1-4])\.dat', re.IGNORECASE | re.ASCII)
EDITED_FILE = re.compile(r'user([1-4])\.edited(?:-\d{8}-\d{6}-[a-f0-9]{6})?\.dat', re.IGNORECASE | re.ASCII)
TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
         '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml'}
MAX_BYTES = 16 * 1024 * 1024


def regular_path(path, base):
    if not path.resolve(strict=True).is_relative_to(base.resolve(strict=True)):
        return False
    while True:
        info = path.lstat()
        if stat.S_ISLNK(info.st_mode) or getattr(info, 'st_file_attributes', 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
            return False
        if path == base:
            return True
        path = path.parent


def scan_slots():
    slots = []
    copies = {}
    for game in GAMES:
        folder = GAME_DIR / game
        try:
            if not regular_path(folder, GAME_DIR):
                continue
            profiles = [folder] + sorted(child for child in folder.iterdir() if child.name.isdecimal())
        except OSError:
            continue
        for profile in profiles:
            try:
                if not regular_path(profile, GAME_DIR):
                    continue
                paths = list(profile.iterdir())
            except OSError:
                continue
            for path in paths:
                copy = EDITED_FILE.fullmatch(path.name)
                if not copy and not SLOT_FILE.fullmatch(path.name):
                    continue
                try:
                    if not path.is_file() or not regular_path(path, GAME_DIR):
                        continue
                    modified = path.stat().st_mtime_ns
                except OSError:
                    continue
                if copy:
                    key = (profile, copy[1])
                    if key not in copies or modified > copies[key][1]:
                        copies[key] = (path, modified)
                else:
                    slots.append((path, modified))
    slots.sort(key=lambda entry: entry[1], reverse=True)
    return slots + sorted(copies.values(), key=lambda entry: entry[1], reverse=True)


def free_slots(profile):
    return [number for number in range(1, 5) if not os.path.lexists(profile / f'user{number}.dat')]


def read_slot(path):
    if not regular_path(path, GAME_DIR) or not path.is_file():
        raise OSError('Not a regular save file')
    with path.open('rb') as source:
        info = os.fstat(source.fileno())
        if info.st_nlink != 1 or info.st_size > MAX_BYTES:
            raise OSError('Unsupported save file')
        data = source.read(MAX_BYTES + 1)
    if len(data) != info.st_size:
        raise OSError('File changed while reading')
    revision = hashlib.sha256(data)
    revision.update(str(info.st_mtime_ns).encode())
    return data, info.st_mtime_ns, f'"{revision.hexdigest()}"'


def save_frame(data):
    start = data.index(b'\x06') + 5
    length = 0
    for shift in range(0, 35, 7):
        offset = start + shift // 7
        if offset >= len(data):
            break
        length |= (data[offset] & 127) << shift
        if data[offset] < 128:
            payload = data[offset + 1:offset + 1 + length]
            if length != len(payload) or not length or length % 4:
                break
            decoded = base64.b64decode(payload, validate=True)
            if not decoded or len(decoded) % 16:
                break
            return data[:start], data[offset + 1 + length:]
    raise ValueError('Invalid save format')


def write_verified(stream, data):
    stream.write(data)
    stream.flush()
    os.fsync(stream.fileno())
    stream.seek(0)
    if stream.read() != data:
        raise OSError('Write verification failed')


def create_copy(path, data):
    with path.open('xb+') as stream:
        try:
            write_verified(stream, data)
        except OSError:
            stream.close()
            path.unlink(missing_ok=True)
            raise


def store_save(path, data, expected, action, number=None):
    destination = path
    if action == 'new':
        if number not in ('1', '2', '3', '4'):
            raise ValueError('Invalid slot number')
        destination = path.with_name(f'user{number}.dat')
        if os.path.lexists(destination):
            raise FileExistsError('Slot already occupied')
    elif action not in ('copy', 'replace') or not SLOT_FILE.fullmatch(path.name):
        raise ValueError('Invalid source or action')
    original, _, revision = read_slot(path)
    if revision != expected:
        return None
    if save_frame(original) != save_frame(data):
        raise ValueError('Save format mismatch')
    stamp = time.strftime('%Y%m%d-%H%M%S') + '-' + secrets.token_hex(3)
    backup = None
    if action == 'copy':
        destination = path.with_name(f'{path.stem}.edited-{stamp}.dat')
        create_copy(destination, data)
    else:
        if action == 'replace':
            backups = path.parent / 'SaveWorkshop-Backups'
            backups.mkdir(exist_ok=True)
            if not regular_path(backups, GAME_DIR) or not backups.is_dir():
                raise OSError('Invalid backup directory')
            backup = backups / f'{path.name}.{stamp}.bak'
            create_copy(backup, original)
        stream = tempfile.NamedTemporaryFile(dir=path.parent, prefix='.workshop-', delete=False)
        temporary = Path(stream.name)
        try:
            with stream:
                write_verified(stream, data)
            if read_slot(path)[2] != revision:
                return None
            if action == 'replace':
                os.replace(temporary, destination)
            elif os.name == 'nt':
                os.rename(temporary, destination)
            else:
                os.link(temporary, destination)
        finally:
            temporary.unlink(missing_ok=True)
    written, modified, revision = read_slot(destination)
    if written != data:
        raise OSError('File changed after saving')
    return destination, modified, revision, str(backup.relative_to(path.parent)) if backup else None


class LocalWorkshop(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send_bytes(self, body, content_type, private=True, etag=None):
        self.send_response(200)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store' if private else 'private, max-age=3600')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        if etag:
            self.send_header('ETag', etag)
        try:
            self.end_headers()
            self.wfile.write(body)
        except ConnectionError:
            self.close_connection = True

    def resource(self):
        server = self.server
        target = unquote(urlsplit(self.path).path)
        if (self.headers.get('Host') != server.host or not target.startswith(server.prefix)
                or self.headers.get('Sec-Fetch-Site') not in (None, 'none', 'same-origin')):
            return None
        server.last_access = time.monotonic()
        return target[len(server.prefix):]

    def register_slot(self, files, path, modified):
        identifier = hashlib.sha256((self.server.prefix + str(path)).encode()).hexdigest()
        url = f'slots/{identifier}.dat'
        files[url] = path
        copy = EDITED_FILE.fullmatch(path.name)
        return {'src': url, 'name': path.name, 'modified': modified // 1000000,
                'folder': str(path.parent), 'game': 'silksong' if GAMES[0] in path.parts else 'hollow',
                'freeSlots': free_slots(path.parent), 'copyOf': int(copy[1]) if copy else None}

    def do_POST(self):
        server = self.server
        resource = self.resource()
        action = self.headers.get('X-Save-Action')
        if (not resource or self.headers.get('Origin') != f'http://{server.host}' or
                self.headers.get_content_type() != 'application/octet-stream' or action not in ('new', 'copy', 'replace')):
            return self.send_error(403)
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= MAX_BYTES:
                return self.send_error(413)
            data = self.rfile.read(size)
            if len(data) != size:
                return self.send_error(400)
            with server.slot_lock:
                path = server.files.get(resource)
                if not path:
                    return self.send_error(404)
                saved = store_save(path, data, self.headers.get('If-Match'), action, self.headers.get('X-Save-Slot'))
                if saved is None:
                    return self.send_error(409)
                destination, modified, revision, backup = saved
                result = self.register_slot(server.files, destination, modified)
                result.update(filename=destination.name, etag=revision, backup=backup)
            return self.send_bytes(json.dumps(result).encode(), 'application/json')
        except ValueError:
            return self.send_error(400)
        except FileExistsError:
            return self.send_error(412 if action == 'new' else 503)
        except OSError:
            return self.send_error(503)

    def do_GET(self):
        server = self.server
        resource = self.resource()
        if not resource:
            return self.send_error(404)
        if resource == 'ping':
            return self.send_bytes(b'ok', 'text/plain')
        if resource == 'slots.json':
            with server.slot_lock:
                files = {}
                listing = [self.register_slot(files, path, modified) for path, modified in scan_slots()]
                server.files = files
            return self.send_bytes(json.dumps(listing).encode(), 'application/json')
        try:
            path = server.files.get(resource)
            if path:
                data, _, revision = read_slot(path)
                return self.send_bytes(data, 'application/octet-stream', etag=revision)
            if resource in server.assets:
                path = server.assets[resource]
                if regular_path(path, ROOT):
                    return self.send_bytes(path.read_bytes(), TYPES[path.suffix], path.suffix == '.html')
        except OSError:
            return self.send_error(404)
        self.send_error(404)


def main():
    if sys.version_info < (3, 9):
        raise SystemExit('Python 3.9+ is required.')
    with ThreadingHTTPServer(('127.0.0.1', 0), LocalWorkshop) as server:
        server.host = f'127.0.0.1:{server.server_port}'
        server.prefix = '/' + secrets.token_urlsafe(24) + '/'
        server.files = {}
        server.slot_lock = threading.Lock()
        server.assets = {'index.html': ROOT / 'index.html'}
        for folder in ('assets', 'js', 'css'):
            for path in (ROOT / folder).rglob('*'):
                if path.suffix in TYPES and path.is_file():
                    server.assets[path.relative_to(ROOT).as_posix()] = path
        url = f'http://{server.host}{server.prefix}index.html?local'
        print(f'Local save workshop: {url}', flush=True)
        print('Keep this window open. Ctrl+C to stop. Exits after 5 minutes of inactivity.', flush=True)
        if '--no-browser' not in sys.argv:
            webbrowser.open(url)
        server.timeout = 2
        server.last_access = time.monotonic()
        try:
            while time.monotonic() - server.last_access < 300:
                server.handle_request()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
