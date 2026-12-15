#!/usr/bin/env python3
"""Принимаем в основной банк №13 ответы, подтверждённые проверкой ФИПИ."""
import argparse
import http.cookiejar
import json
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

BASE = 'https://oge.fipi.ru/bank/'
PROJECT = 'DE0E276E497AB3784C3FC4CC20248DC0'
BANK = Path(__file__).resolve().parents[1] / 'oge13-fipi-bank.js'
ROW = re.compile(r'^  (\{"fipi":.+\}),$', re.M)
USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130 Safari/537.36'


def post(opener, path, values):
    data = urllib.parse.urlencode({**values, 'proj': PROJECT}).encode()
    request = urllib.request.Request(BASE + path, data=data, headers={'User-Agent': USER_AGENT})
    with opener.open(request, timeout=15) as result:
        return result.read().decode('cp1251', errors='replace')


def check(opener, guid, ident, answer):
    page = post(opener, 'questions.php', {'search': '1', 'pagesize': 10, 'qid': ident})
    if guid.lower() not in page.lower():
        raise ValueError(f'На ФИПИ не открылось задание {ident}')
    verdict = post(opener, 'solve.php', {'guid': guid, 'answer': answer, 'ajax': 1})
    return verdict.strip().split(':', 1)[0].strip()


def enable_confirmed(ident, answer):
    # Прочитываем файл перед заменой, чтобы сохранить правки, сделанные во время сверки.
    source = BANK.read_text()
    for match in ROW.finditer(source):
        row = json.loads(match[1])
        if row['fipi'] == ident and row['args'][3] + 1 == answer:
            updated = match[1].replace('"checked":false', '"checked":true')
            temp = BANK.with_suffix('.js.pending')
            temp.write_text(source[:match.start(1)] + updated + source[match.end(1):])
            temp.replace(BANK)
            return
    raise ValueError(f'Задание {ident} было изменено после начала сверки')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='Исходная выгрузка ФИПИ oge_math/tasks.json')
    parser.add_argument('--limit', type=int, default=130, help='Максимум ответов для сверки')
    parser.add_argument('--dry-run', action='store_true', help='Сверить состав файлов без обращения к сайту')
    args = parser.parse_args()
    source = {row['id']: row['guid'] for row in json.loads(args.source.read_text())}
    rows = [json.loads(match[1]) for match in ROW.finditer(BANK.read_text())]
    if len(rows) != 130 or len({row['fipi'] for row in rows}) != len(rows):
        raise SystemExit('Ожидались 130 заданий с разными номерами ФИПИ')
    pending = [row for row in rows if not row['checked']]
    for row in rows:
        ident = row['fipi']
        if ident not in source or not re.fullmatch('[A-Fa-f0-9]{32}', source[ident]):
            raise SystemExit(f'В исходной выгрузке отсутствует GUID задания {ident}')
    if args.dry_run:
        print(f'Номера исходной выгрузки совпали: {len(rows)} из {len(rows)}. Ожидают сверки: {len(pending)}.')
        return 0
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    confirmed = rejected = 0
    for row in pending[:args.limit]:
        ident, answer = row['fipi'], row['args'][3] + 1
        try:
            code = check(opener, source[ident], ident, answer)
        except (urllib.error.URLError, TimeoutError, ValueError) as error:
            print(f'{ident} · Проверка недоступна · {error}', file=sys.stderr)
            return 1
        if code == '3':
            enable_confirmed(ident, answer)
            confirmed += 1
            print(f'{ident} · Ответ {answer} подтверждён', flush=True)
        elif code == '2':
            rejected += 1
            print(f'{ident} · ФИПИ отклонил ответ {answer}', flush=True)
        else:
            print(f'{ident} · Сайт не вернул результат проверки', file=sys.stderr)
            return 1
        time.sleep(1.0)
    print(f'Подтверждено за запуск: {confirmed}. Отклонено: {rejected}.')
    return int(bool(rejected))


if __name__ == '__main__':
    sys.exit(main())
