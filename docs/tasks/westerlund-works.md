# Plan: shipyards, defences and construction' in l:
  def walk(o):
    if isinstance(o,str):
      if '# Plan: shipyards, defences and construction' in o and 'Critical Files' in o: yield o
    elif isinstance(o,dict):
      for v in o.values(): yield from walk(v)
    elif isinstance(o,list):
      for v in o: yield from walk(v)
  for t in walk(json.loads(l)): best=t
t=best[best.index('# Plan: shipyards'):]
t=t[:t.index('
