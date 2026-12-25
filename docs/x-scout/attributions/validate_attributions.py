#!/usr/bin/env python3
"""Validate attributions-2026-12-16.jsonl.
Checks: every line parses as JSON; required fields present; role in allowed set; date format;
quote <= 360 chars; accessed == 2026-12-16; actor_id is one of the 50 profile ids;
every quote is an exact substring of its saved source file (raw bytes decoded as UTF-8, no normalization);
every non-null record_id exists in the repo's data/instruments and data/signals JSONL;
for X sources, the saved file is the x connector JSON and names the post id in the url;
date within 2025-01-01..2026-12-16 for new events (record_id null), except flagged."""
import json, glob, os, re, sys
BASE='/workspace/jt-side/triad'; REPO='/workspace/jt-side/triad-main'
ROLES={'sponsor','signer','issuer','shipper','litigant','court','testified','statement','opposed','supported'}
ids=set()
for f in glob.glob(REPO+'/data/instruments/*.jsonl')+glob.glob(REPO+'/data/signals/*.jsonl'):
    for l in open(f):
        if l.strip(): ids.add(json.loads(l)['id'])
prof=[p['id'] for p in json.load(open(REPO+'/data/profiles/profiles-2026-12-15.json'))['profiles']]
prof+=[p['id'] for p in json.load(open(REPO+'/data/profiles/profiles-wave3-2026-12-16.json'))['profiles']]
prof=set(prof)
res=dict(lines=0, parsed=0, errors=[], repo_record_ids=len(ids), profiles=len(prof))
for n,l in enumerate(open(BASE+'/attributions-2026-12-16.jsonl'),1):
    if not l.strip(): continue
    res['lines']+=1
    try: r=json.loads(l); res['parsed']+=1
    except Exception as e: res['errors'].append(f'line {n}: parse error {e}'); continue
    for k in ['actor_id','record_id','role','date','url','quote','accessed']:
        if k not in r: res['errors'].append(f'line {n}: missing {k}')
    if r.get('actor_id') not in prof: res['errors'].append(f'line {n}: unknown actor {r.get("actor_id")}')
    if r.get('role') not in ROLES: res['errors'].append(f'line {n}: bad role {r.get("role")}')
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', r.get('date','')): res['errors'].append(f'line {n}: bad date')
    if r.get('accessed')!='2026-12-16': res['errors'].append(f'line {n}: accessed')
    if len(r.get('quote',''))>360: res['errors'].append(f'line {n}: quote too long')
    if not re.match(r'https?://', r.get('url','')): res['errors'].append(f'line {n}: bad url')
    if r.get('record_id') is not None and r['record_id'] not in ids: res['errors'].append(f'line {n}: record_id {r["record_id"]} not in repo')
    sf=r.get('source_file')
    p=os.path.join(BASE,'attrib-sources',sf or '')
    if not sf or not os.path.exists(p): res['errors'].append(f'line {n}: missing source file {sf}'); continue
    s=open(p,encoding='utf-8',errors='strict').read()
    if r['quote'] not in s: res['errors'].append(f'line {n}: quote not substring of {sf}')
    if 'x.com/' in r['url']:
        m=re.search(r'/status/(\d+)', r['url'])
        if not sf.startswith('xapi_') or (m and m.group(1) not in sf): res['errors'].append(f'line {n}: X source not x connector JSON')
        if 'fxtwitter' in s or 'syndication' in s: res['errors'].append(f'line {n}: mirror text in X source')
    if r.get('record_id') is None and not ('2025-01-01' <= r['date'] <= '2026-12-16'):
        res['errors'].append(f'line {n}: new event date out of window {r["date"]}')
res['passed']=not res['errors']
print(json.dumps(res, indent=1, ensure_ascii=False))
