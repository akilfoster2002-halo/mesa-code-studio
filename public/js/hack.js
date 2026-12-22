/* =====================================================================
   ESCAPE ROOM HACKATHON (/hackathon): what the page, the server tests and the teacher view share.
   A team has 4 places. Each place is a room, and each student codes one room on their own computer:
     1 riddle   2 number lock   3 choices   4 final door
   MAIN plays the rooms in order as one game. A room starts with door = "locked" and is asked again
   until its code says door = "open". Every room shares its variables, so room 4 can use name from room 1.
   Saved as py.code.hack (the student's own room). Teams: cs_classes data.hack = { phase, teams:[{ name, slots:[username|null ×4] }] }.
   ===================================================================== */
(function(root){
  // the code without comments, and with empty strings, so words inside "quotes" do not count
  const bare = s => (s || '').replace(/("""[\s\S]*?"""|'''[\s\S]*?''')/g, '""').replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|#[^\n]*/g, m => m[0] === '#' ? '' : /^.open.$/i.test(m) ? '"open"' : '""');
  const count = (s, re) => (bare(s).match(re) || []).length;
  const opens = s => /^[ \t]+door\s*=\s*"open"/m.test(bare(s)), hasIf = s => /^\s*if\b.+:/m.test(bare(s)), hasElse = s => /^\s*else\s*:/m.test(bare(s)), hasElif = s => /^\s*elif\b.+:/m.test(bare(s));
  const g = (en, es, ok) => ({ en, es, ok });
  const ROOMS = [
    { id:'riddle', icon:'🧩', en:'Riddle coder', es:'Código del acertijo', skill:'input · if / else',
      goals:[ g('Ask for the name: name = input()', 'Pide el nombre: name = input()', s => /^\s*name\s*=\s*input\s*\(/m.test(bare(s))), g('Ask a riddle', 'Haz un acertijo', s => count(s, /\binput\s*\(/g) >= 2),
        g('if / else: the right answer opens the door', 'if / else: la respuesta correcta abre la puerta', s => hasIf(s) && hasElse(s) && opens(s)) ],
      star:g('elif: a hint for a close answer', 'elif: una pista si casi acierta', s => hasElif(s) && opens(s)),
      example:'print("You are in a dark house.")\nname = input("What is your name? ")\nanswer = input("What has keys but no doors? ")\nif answer == "piano":\n    print("Click!")\n    door = "open"\nelse:\n    print("Nothing happens.")\n', win:['Ana', 'piano'] },
    { id:'math', icon:'🔢', en:'Number lock coder', es:'Código del candado de números', skill:'int(input()) · numbers',
      goals:[ g('Make 2 number variables', 'Crea 2 variables con números', s => count(s, /^\s*[A-Za-z_]\w*\s*=\s*-?\d+(?:\.\d+)?\s*$/gm) >= 2), g('Ask for a number: int(input())', 'Pide un número: int(input())', s => count(s, /\bint\s*\(\s*input\s*\(/g) >= 1),
        g('if / else: the right number opens the door', 'if / else: el número correcto abre la puerta', s => hasIf(s) && hasElse(s) && opens(s)) ],
      star:g('A second number to find', 'Un segundo número', s => count(s, /\bint\s*\(\s*input\s*\(/g) >= 2 && opens(s)),
      example:'ghosts = 4\nbats = 3\nprint("4 ghosts and 3 bats fly out.")\ncode = int(input("How many in all? "))\nif code == ghosts + bats:\n    print("Beep! Right code.")\n    door = "open"\nelse:\n    print("Wrong code.")\n', win:['7'] },
    { id:'choice', icon:'🔀', en:'Choice coder', es:'Código de opciones', skill:'if / elif / else',
      goals:[ g('Print 3 choices', 'Muestra 3 opciones', s => count(s, /\bprint\s*\(/g) >= 3), g('Ask which one', 'Pregunta cuál', s => count(s, /\binput\s*\(/g) >= 1),
        g('if / elif / else: only one opens the door', 'if / elif / else: solo una abre la puerta', s => hasIf(s) && hasElif(s) && hasElse(s) && opens(s)) ],
      star:g('A question inside a choice', 'Una pregunta dentro de una opción', s => /^[ \t]+.*\binput\s*\(/m.test(bare(s)) && opens(s)),
      example:'print("1. Go up the stairs")\nprint("2. Open the window")\nprint("3. Look under the rug")\npick = input("1, 2 or 3? ")\nif pick == "1":\n    print("The stairs break.")\nelif pick == "2":\n    print("It is stuck.")\nelse:\n    print("You find a key!")\n    door = "open"\n', win:['3'] },
    { id:'final', icon:'🔑', en:'Final door coder', es:'Código de la puerta final', skill:'and · the ending',
      goals:[ g('Ask 2 things', 'Pide 2 cosas', s => count(s, /\binput\s*\(/g) >= 2), g('if with and: both right opens the door', 'if con and: las dos correctas abren la puerta', s => /^\s*if\b.+\band\b.+:/m.test(bare(s)) && hasElse(s) && opens(s)),
        g('Print an ending with name', 'Muestra un final con name', s => /\bprint\s*\([^\n]*\bname\b/.test(bare(s)) || /\bprint\s*\(\s*f["'][^\n]*\{\s*name\s*\}/.test(s || '')) ],
      star:g('Put the ending in a function', 'Pon el final en una función', s => { const m = /^\s*def\s+([A-Za-z_]\w*)\s*\(/m.exec(bare(s)); return !!m && count(s, new RegExp('\\b' + m[1] + '\\s*\\(', 'g')) >= 2; }),
      example:'color = input("What color is the ghost? ")\nword = input("What is the magic word? ")\nif color == "white" and word == "boo":\n    print("You are free,", name)\n    door = "open"\nelse:\n    print("The ghost laughs.")\n', win:['white', 'boo'] }
  ];
  const starter = n => { const r = ROOMS[n]; return '# Room ' + (n + 1) + '\n' + r.goals.map((x, i) => '# ' + (i + 1) + '. ' + x.en + '\n\n').join(''); };
  const started = (n, code) => !!code && bare(code).trim() !== '';
  const goals = (n, code) => { const r = ROOMS[n]; return { got:r.goals.map(x => !!x.ok(code)), star:!!r.star.ok(code) }; };
  const MAIN = `import builtins, os, sys, traceback
_real, _asked = input, [0]
def _ask(p=''):
    a = _real(p); _asked[0] += 1
    return a
builtins.input = _ask
_g = {'__name__': '__main__', 'name': 'Player'}
_rooms = sorted(f for f in os.listdir('.') if f.startswith('room') and f.endswith('.py'))
for _f in _rooms:
    print(('\\n' if _f != _rooms[0] else '') + '🚪 Room ' + _f[4])
    with open(_f, encoding='utf-8') as _h: _src = _h.read()
    _tries = 0
    while True:
        _g['door'] = 'locked'; _asked[0] = 0
        try: exec(compile(_src, _f, 'exec'), _g)
        except Exception as _e:
            sys.stdout.flush()
            _tb = None if isinstance(_e, SyntaxError) else _e.__traceback__.tb_next
            sys.stderr.write(''.join(traceback.format_exception(type(_e), _e, _tb))); sys.stderr.flush()
            sys.exit(1)
        _tries += 1
        if str(_g.get('door')).strip().lower() == 'open': print('✅ The door opens!'); break
        if not _asked[0]: print('🚧 This room is not ready yet.'); break
        if _tries == 5: print('💥 5 tries! The door falls down.'); break
        print('🔒 Try again!')
if len(_rooms) > 1: print('\\n🏆 You escaped!')
`;
  // rooms: [code or null ×4] → the files Python gets. only: just that room
  const files = (rooms, only) => { const out = { 'main.py':MAIN }; rooms.forEach((c, i) => { if(c != null && (only == null || only === i)) out['room' + (i + 1) + '.py'] = c.replace(/\s*$/, '\n'); }); return out; };
  const API = { ROOMS, MAIN, starter, started, goals, files };
  if(typeof module !== 'undefined' && module.exports) module.exports = API; else root.HACK = API;
})(typeof window !== 'undefined' ? window : this);
