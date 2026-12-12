// "Gate Hunter" campaign: an original hunter-and-gates story told through Interface (system) windows.
// Five chapters (Zones), ten quest lessons (Stages) with quizzes, graded coding trials, offline CTF gates
// and Side Quests. Seeded idempotently by seed-demo.ts; `solution` fields are only used by verify-demo.ts.
import { createHash } from "node:crypto";
import { b64, ctf, hex, log, shift, type Campaign } from "./demo-content.js";

const sys = (...lines: string[]) => ({ type: "text", content: ["[ THE INTERFACE ]", ...lines].join("\n") });
const story = (content: string) => ({ type: "text", content });
const code = (language: string, content: string) => ({ type: "code", language, content });
const xorBytes = (s: string, k: number) => [...Buffer.from(s)].map((c) => c ^ k);
const javaMain = (body: string) => `import java.util.*;\npublic class Main {\n    public static void main(String[] args) {\n        Scanner in = new Scanner(System.in);\n${body}    }\n}\n`;

// Gate list whose rows are shuffled; sorting by seq spells the flag.
const sortedGatesFlag = "RSH{order_reveals_the_truth}";
const sortedGates = [...sortedGatesFlag].map((ch, i) => ({ ch, seq: i + 1 }))
  .map((row, i, all) => all[(i * 11) % all.length]!)
  .map(({ ch, seq }) => `gate seq=${String(seq).padStart(2, "0")} sigil=${ch}`);

const pin = "4729";
const pinHash = createHash("sha256").update(pin).digest("hex");

const jwtHeader = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
const jwtPayload = Buffer.from(JSON.stringify({ sub: "raid-leader", rank: "S", flag: "RSH{alg_none_is_no_signature}" })).toString("base64url");

const acrostic = [
  "Not every hunter is born strong.",
  "Only the ones who keep climbing ever see the top.",
  "Levels are earned, never given.",
  "In the deepest gate, I waited for you.",
  "My throne was never meant to last.",
  "If you are reading this, the Interface chose well.",
  "Take the crown. Then walk out of the dark.",
];

export const GATE_HUNTER: Campaign = {
  region: {
    name: "Gate Hunter: The Awakening Protocol",
    slug: "gate-hunter",
    description: "An original hunter saga in five chapters. Rise from the weakest E-rank to the hunter who clears the final gate.",
    storyIntro: "Ten years ago the Gates opened over Meridian City. Hunters awakened. You were ranked E, the weakest of them all. Then, inside a gate that should have killed you, a blue window appeared: [ PLAYER REGISTERED. DAILY QUEST ISSUED. ]",
  },
  zones: [
    { name: "Chapter 1: The Weakest Hunter", slug: "ch1-the-weakest-hunter", description: "An E-rank hunter, a dungeon that should have been safe, and a window only you can see." },
    { name: "Chapter 2: The Interface Speaks", slug: "ch2-the-interface-speaks", description: "The Interface talks in runes and ciphers. Fail its quests and the Penalty Zone awaits." },
    { name: "Chapter 3: The Red Gate", slug: "ch3-the-red-gate", description: "A red gate locks its raid party inside. Someone in the guild lied, and the logs know who." },
    { name: "Chapter 4: The Job Change Trial", slug: "ch4-the-job-change-trial", description: "The Interface offers a class. First, prove you can rank, search and break a seal." },
    { name: "Chapter 5: The Throne Beneath the Gate", slug: "ch5-the-throne-beneath-the-gate", description: "The S-rank gate over the river. The Hollow Warden waits at the bottom." },
  ],
  stages: [
    {
      slug: "e-rank-awakening", title: "E-Rank Awakening", zone: 0, difficulty: "beginner", xp: 20, competencies: ["programming.fundamentals"],
      lesson: [
        story("The healer's tent smells of iron. Everyone else in the raid is C-rank or better. You are the one they bring to carry the potions.\n\nThen the boss room doors slam shut, and the statues start to move."),
        sys("A new Player has been detected.", "Rank: E    Level: 1", "Every task you are given reads its input and writes its output. Nothing more, nothing less."),
        story("Every trial the Interface sets is graded on standard input and standard output. Read the numbers it gives you, decide, and print exactly what it expects."),
        code("python", "pushups, situps, squats, km = map(int, input().split())\nif pushups >= 100:\n    print(\"strong\")\nelse:\n    print(\"not yet\")"),
        story("`map(int, input().split())` turns one line like `100 100 100 10` into four integers. `if` / `else` picks which line to print."),
      ],
      quiz: [
        ["What does `input().split()` return for the line `100 100 100 10`?", "['100', '100', '100', '10']", "[100, 100, 100, 10]", "'100100100010'"],
        ["Which expression is True only when both conditions hold?", "a >= 100 and b >= 100", "a >= 100 or b >= 100", "a >= 100 + b >= 100"],
        ["How does the Interface grade a trial?", "It compares your printed output to the expected output", "It reads your variable names", "It checks how long your code is"],
      ],
    },
    {
      slug: "the-daily-quest", title: "The Daily Quest", zone: 0, difficulty: "beginner", xp: 20, competencies: ["programming.control-flow"],
      lesson: [
        sys("DAILY QUEST: Preparation to Become Strong", "  Push-ups   0/100", "  Sit-ups    0/100", "  Squats     0/100", "  Running    0/10 km", "WARNING: Failure to complete the daily quest will result in a penalty."),
        story("Nobody else can see the window. You do the push-ups anyway. On the third morning, your level ticks up, and the ache in your arms feels like progress."),
        story("Levels follow a rule: going from level L to level L+1 costs L x 100 XP. A `while` loop is the natural way to spend XP one level at a time."),
        code("javascript", "let xp = 250, level = 1;\nwhile (xp >= level * 100) {\n  xp -= level * 100;\n  level++;\n}\nconsole.log(level); // 2"),
      ],
      quiz: [
        ["When does a `while` loop stop?", "When its condition becomes false", "After exactly one pass", "When it prints something"],
        ["With 'level L costs L x 100 XP', how much total XP reaches level 3 from level 1?", "300", "200", "600"],
        ["What does `level++` do?", "Adds 1 to level", "Doubles level", "Resets level to 0"],
      ],
    },
    {
      slug: "system-messages", title: "System Messages", zone: 1, difficulty: "beginner", xp: 25, competencies: ["security.secure-coding", "programming.data-structures"],
      lesson: [
        sys("Message received from the Gate wall.", "Format: unknown.", "Hint: a message you can read without a key was never secret."),
        story("The walls of the low-rank gates are carved with runes that other hunters ignore. You notice they repeat, and repetition is a pattern."),
        story("Hex, binary, base64 and letter shifts like ROT13 or Caesar are encodings. Anyone can reverse them. Real secrets need encryption with a key."),
        code("python", "import base64\nprint(bytes.fromhex('525348').decode())          # RSH\nprint(base64.b64decode('UlNI').decode())          # RSH\nprint(chr(int('01010010', 2)))                    # R"),
      ],
      quiz: [
        ["Which of these needs a secret key to reverse?", "AES encryption", "Base64", "Hex"],
        ["How many bits make up one ASCII character written in binary here?", "8", "4", "16"],
        ["A Caesar shift of 3 turns `A` into…", "D", "C", "X"],
      ],
    },
    {
      slug: "the-penalty-zone", title: "The Penalty Zone", zone: 1, difficulty: "beginner", xp: 25, competencies: ["programming.control-flow", "programming.fundamentals"],
      lesson: [
        sys("The Daily Quest was not completed.", "You will be moved to the Penalty Zone.", "Duration: 4 hours. Objective: survive."),
        story("Sand to the horizon. Something huge moves under it. Wave after wave, you count your HP down and refuse to let it reach zero."),
        story("Tracking a running total and stopping the moment it crosses a line is a loop with an early exit. In C, that is a `for` loop with a `return` inside."),
        code("c", "#include <stdio.h>\nint main(void) {\n    int hp = 100, dmg;\n    for (int i = 1; scanf(\"%d\", &dmg) == 1; i++) {\n        hp -= dmg;\n        if (hp <= 0) { printf(\"down at %d\\n\", i); return 0; }\n    }\n    printf(\"alive %d\\n\", hp);\n    return 0;\n}"),
      ],
      quiz: [
        ["What does `scanf(\"%d\", &dmg)` return when it reads one number?", "1", "0", "The number itself"],
        ["Which statement leaves `main` immediately?", "return 0;", "continue;", "printf();"],
        ["HP starts at 100. Waves deal 50, 49, then 1. After which wave is HP 0?", "3", "2", "It never reaches 0"],
      ],
    },
    {
      slug: "hunter-association-logs", title: "Hunter Association Logs", zone: 2, difficulty: "intermediate", xp: 30, competencies: ["security.authentication", "programming.data-structures"],
      lesson: [
        story("The red gate closed with twelve hunters inside. Only nine came out. The Association says it was an accident. The access logs say otherwise."),
        sys("Skill acquired: [ Detection ]", "Patterns in logs are visible to you now. Unusual hours. Unusual paths. Unusual users."),
        story("Defenders read logs looking for outliers: logins outside working hours, many failures from one source, and paths like `../` that try to climb out of a folder."),
        code("text", "09:12:03 LOGIN OK   user=mira\n03:14:07 LOGIN OK   user=???      <- outside 08:00-18:00\nGET /files?name=..%2F..%2Fetc%2Fpasswd  <- path traversal, percent-encoded"),
      ],
      quiz: [
        ["`%2F` in a URL decodes to…", "/", "%", "\\"],
        ["Why is `../` in a file path suspicious?", "It tries to climb out of the allowed folder", "It is always a typo", "It makes the request faster"],
        ["A login at 03:14 when everyone works 08:00-18:00 is a…", "Time-based anomaly worth investigating", "Guaranteed attack", "Normal event"],
      ],
    },
    {
      slug: "the-traitor-in-the-raid", title: "The Traitor in the Raid", zone: 2, difficulty: "intermediate", xp: 30, competencies: ["security.input-validation", "security.authentication"],
      lesson: [
        story("The traitor walked through the guild gate with an S-rank pass. Nobody checked. The pass was a cookie, and the cookie said whatever its owner wanted it to say."),
        sys("Quest: Unmask the Traitor", "Lesson: Never trust what the client tells you about itself."),
        story("Anything the client holds (cookies, tokens, form fields) can be edited. Validate input strictly with an allowlist, and keep roles and ranks on the server. A JWT with `alg: none` has no signature at all."),
        code("python", "import re\nprint(bool(re.fullmatch(r\"[EDCBAS]-[0-9]{4}\", \"S-0001\")))  # True\nprint(bool(re.fullmatch(r\"[EDCBAS]-[0-9]{4}\", \"S-01\")))    # False"),
      ],
      quiz: [
        ["Where should a user's rank or role be decided?", "On the server", "In a cookie the browser sends", "In a hidden form field"],
        ["What does `re.fullmatch` require?", "The whole string matches the pattern", "Any substring matches", "The first character matches"],
        ["A JWT whose header says `alg: none`…", "Carries no signature, so anyone can forge it", "Is encrypted", "Is signed with the strongest algorithm"],
      ],
    },
    {
      slug: "rank-sorting", title: "Rank Sorting", zone: 3, difficulty: "intermediate", xp: 30, competencies: ["programming.data-structures", "programming.fundamentals"],
      lesson: [
        sys("Job Change Quest unlocked.", "Trial 1: Order the hunters. Find the gate.", "Time limit: none. Mercy: none."),
        story("The trial hall shows a roster of hunters and a corridor of a thousand gates sorted by power. Walking it one door at a time would take days. Halving it takes ten steps."),
        story("Sorting with a comparator lets you order by power and break ties by name. On sorted data, binary search finds a target in O(log n) by halving the range each step."),
        code("cpp", "int lo = 0, hi = n - 1;\nwhile (lo <= hi) {\n    int mid = lo + (hi - lo) / 2;\n    if (a[mid] == t) return mid;\n    if (a[mid] < t) lo = mid + 1; else hi = mid - 1;\n}\nreturn -1;"),
      ],
      quiz: [
        ["Binary search requires the data to be…", "Sorted", "Unique strings", "Stored in a linked list"],
        ["About how many steps does binary search need for 1,000 sorted items?", "10", "500", "1000"],
        ["Why write `lo + (hi - lo) / 2` instead of `(lo + hi) / 2`?", "It avoids integer overflow", "It is faster to type", "It rounds up"],
      ],
    },
    {
      slug: "the-trial-of-hashes", title: "The Trial of Hashes", zone: 3, difficulty: "intermediate", xp: 35, competencies: ["security.secure-coding", "security.authentication"],
      lesson: [
        sys("Trial 2: Break the seal.", "The vault is locked with a hash and a single-byte key.", "A seal is only as strong as its smallest secret."),
        story("The old guild master sealed the vault with a 4-digit PIN, hashed with SHA-256 and no salt. Ten thousand guesses. You have all night."),
        story("Hashes are one-way, but a tiny input space can be brute-forced. Salts and slow hashes (bcrypt, argon2) exist for that reason. XOR with a single-byte key falls to 256 guesses, or to one known plaintext byte."),
        code("python", "import hashlib\ntarget = '...'\nfor n in range(10000):\n    guess = f'{n:04d}'\n    if hashlib.sha256(guess.encode()).hexdigest() == target:\n        print(guess)"),
      ],
      quiz: [
        ["Why is an unsalted SHA-256 of a 4-digit PIN weak?", "There are only 10,000 possible inputs to try", "SHA-256 is reversible", "Hashes are stored in plaintext"],
        ["If `c = p XOR k`, how do you recover p?", "p = c XOR k", "p = c - k", "p = c AND k"],
        ["Which is designed for storing passwords?", "argon2", "base64", "ROT13"],
      ],
    },
    {
      slug: "dungeon-boss-raid", title: "Dungeon Boss Raid", zone: 4, difficulty: "advanced", xp: 40, competencies: ["programming.data-structures", "programming.control-flow"],
      lesson: [
        story("The river gate is S-rank. The Association sends its best. The Interface sends you."),
        sys("Emergency Quest: Reach the Boss Room.", "The dungeon is a maze. Walls do not move. Neither should your logic."),
        story("Breadth-first search explores a grid layer by layer from the start, so the first time it reaches the boss is the shortest path. Use a queue and mark cells as seen."),
        code("python", "from collections import deque\nq = deque([(sr, sc, 0)])\nseen = {(sr, sc)}\nwhile q:\n    r, c, d = q.popleft()\n    # check boss, then push unseen open neighbours with d + 1"),
      ],
      quiz: [
        ["Why does BFS find the shortest path on an unweighted grid?", "It visits cells in order of distance from the start", "It always goes right first", "It tries random moves"],
        ["Which data structure does BFS use?", "A queue", "A stack", "A heap only"],
        ["Why mark cells as seen?", "So they are not explored twice", "To make walls", "To print the path"],
      ],
    },
    {
      slug: "the-final-level-up", title: "The Final Level Up", zone: 4, difficulty: "advanced", xp: 50, competencies: ["security.authentication", "programming.fundamentals"],
      lesson: [
        story("The Hollow Warden does not fight. It sits on a throne of broken gates and speaks: 'I was the last Player. Read what I left you.'"),
        sys("Final Quest: Re-evaluation.", "Your stats will be measured. Your rank will be reassigned.", "Hidden reward: unknown."),
        story("Basic auth sends `user:password` base64 encoded: anyone who captures the request can read it. The rank re-evaluation is a chain of `if / else if` thresholds, checked from highest to lowest."),
        code("javascript", "const total = str + agi + sen + vit;\nconst rank = total >= 400 ? 'S' : total >= 300 ? 'A' : 'B';"),
      ],
      quiz: [
        ["What protects an HTTP Basic auth header from being read in transit?", "TLS (HTTPS)", "Base64", "The word 'Basic'"],
        ["When checking rank thresholds with else-if, start from…", "The highest threshold", "The lowest threshold", "Any order, it never matters"],
        ["`Basic d2FyZGVuOnB3`: what is the part after `Basic`?", "base64 of user:password", "A SHA-256 hash", "An encrypted token"],
      ],
    },
  ],
  coding: [
    {
      id: "gh-py-daily-quest", stage: "e-rank-awakening", title: "Daily Quest check-in", language: "python", difficulty: "beginner", competencies: ["programming.control-flow"], xp: 10,
      prompt: "Read four integers on one line: push-ups, sit-ups, squats and km run. Print QUEST COMPLETE if push-ups, sit-ups and squats are each at least 100 and the run is at least 10 km. Otherwise print PENALTY ZONE.",
      starter: "pushups, situps, squats, km = map(int, input().split())\n",
      examples: [{ input: "100 100 100 10", expected: "QUEST COMPLETE" }],
      hidden: [{ input: "99 100 100 10", expected: "PENALTY ZONE" }, { input: "150 200 100 12", expected: "QUEST COMPLETE" }, { input: "100 100 100 9", expected: "PENALTY ZONE" }],
      solution: "pushups, situps, squats, km = map(int, input().split())\nprint(\"QUEST COMPLETE\" if min(pushups, situps, squats) >= 100 and km >= 10 else \"PENALTY ZONE\")\n",
    },
    {
      id: "gh-js-level-up", stage: "the-daily-quest", title: "Level up", language: "javascript", difficulty: "beginner", competencies: ["programming.control-flow"], xp: 15,
      prompt: "Going from level L to level L+1 costs L x 100 XP. Starting at level 1, read the total XP earned and print the level reached.",
      starter: "const xp = Number(require('fs').readFileSync(0, 'utf8').trim());\n",
      examples: [{ input: "0", expected: "1" }, { input: "300", expected: "3" }],
      hidden: [{ input: "99", expected: "1" }, { input: "299", expected: "2" }, { input: "999", expected: "4" }, { input: "1000", expected: "5" }],
      solution: "let xp = Number(require('fs').readFileSync(0, 'utf8').trim());\nlet level = 1;\nwhile (xp >= level * 100) { xp -= level * 100; level++; }\nconsole.log(level);\n",
    },
    {
      id: "gh-py-caesar-rune", stage: "system-messages", title: "Read the shifted rune", language: "python", difficulty: "beginner", competencies: ["programming.fundamentals", "security.secure-coding"], xp: 15,
      prompt: "The Interface shifted every letter forward by k (wrapping Z to A). Read k on the first line and the ciphertext on the second, then print the decoded text. Keep case; leave non-letters unchanged.",
      starter: "k = int(input())\ntext = input()\n",
      examples: [{ input: "3\nKhoor", expected: "Hello" }],
      hidden: [{ input: "13\nTngr bcra", expected: "Gate open" }, { input: "1\nB-sbol!", expected: "A-rank!" }, { input: "25\nZ", expected: "A" }],
      solution: "k = int(input())\ntext = input()\nout = ''\nfor ch in text:\n    if ch.isalpha() and ch.isascii():\n        base = 65 if ch.isupper() else 97\n        out += chr((ord(ch) - base - k) % 26 + base)\n    else:\n        out += ch\nprint(out)\n",
    },
    {
      id: "gh-c-penalty-waves", stage: "the-penalty-zone", title: "Survive the Penalty Zone", language: "c", difficulty: "beginner", competencies: ["programming.control-flow"], xp: 20,
      prompt: "You start with 100 HP. The first line holds n, the second n integers: the damage of each wave. Print SURVIVED <hp> if HP stays above 0 after all waves. Otherwise print FALLEN AT WAVE <i> for the first wave (1-indexed) that drops HP to 0 or below.",
      starter: "#include <stdio.h>\nint main(void) {\n    int n;\n    scanf(\"%d\", &n);\n    return 0;\n}\n",
      examples: [{ input: "3\n10 20 30", expected: "SURVIVED 40" }],
      hidden: [{ input: "2\n60 40", expected: "FALLEN AT WAVE 2" }, { input: "1\n0", expected: "SURVIVED 100" }, { input: "4\n50 49 1 5", expected: "FALLEN AT WAVE 3" }],
      solution: "#include <stdio.h>\nint main(void) {\n    int n, d, hp = 100;\n    scanf(\"%d\", &n);\n    for (int i = 1; i <= n; i++) {\n        scanf(\"%d\", &d);\n        hp -= d;\n        if (hp <= 0) { printf(\"FALLEN AT WAVE %d\\n\", i); return 0; }\n    }\n    printf(\"SURVIVED %d\\n\", hp);\n    return 0;\n}\n",
    },
    {
      id: "gh-py-license", stage: "the-traitor-in-the-raid", title: "Validate the hunter license", language: "python", difficulty: "intermediate", competencies: ["security.input-validation"], xp: 20,
      prompt: "A hunter license ID is a rank letter (E, D, C, B, A or S), a dash, then exactly 4 digits 0-9, e.g. S-0001. Read one line and print VALID or INVALID. Reject anything else.",
      starter: "license = input()\n",
      examples: [{ input: "S-0001", expected: "VALID" }],
      hidden: [{ input: "F-1234", expected: "INVALID" }, { input: "E-123", expected: "INVALID" }, { input: "A-12345", expected: "INVALID" }, { input: "e-1234", expected: "INVALID" }, { input: "B-0420", expected: "VALID" }],
      solution: "import re\nlicense = input()\nprint(\"VALID\" if re.fullmatch(r\"[EDCBAS]-[0-9]{4}\", license) else \"INVALID\")\n",
    },
    {
      id: "gh-java-rank-board", stage: "rank-sorting", title: "The ranking board", language: "java", difficulty: "intermediate", competencies: ["programming.data-structures"], xp: 25,
      prompt: "The first line holds n. Each of the next n lines holds a hunter's name and power. Print the names sorted by power (highest first), breaking ties by name in ascending order, one per line.",
      starter: javaMain("        int n = in.nextInt();\n"),
      examples: [{ input: "3\nkai 50\nmira 90\nrook 50", expected: "mira\nkai\nrook" }],
      hidden: [{ input: "1\nsolo 1", expected: "solo" }, { input: "4\nb 10\na 10\nc 30\nd 5", expected: "c\na\nb\nd" }],
      solution: javaMain("        int n = in.nextInt();\n        String[] names = new String[n];\n        int[] power = new int[n];\n        Integer[] idx = new Integer[n];\n        for (int i = 0; i < n; i++) { names[i] = in.next(); power[i] = in.nextInt(); idx[i] = i; }\n        Arrays.sort(idx, (x, y) -> power[x] != power[y] ? power[y] - power[x] : names[x].compareTo(names[y]));\n        for (int i : idx) System.out.println(names[i]);\n"),
    },
    {
      id: "gh-cpp-gate-search", stage: "rank-sorting", title: "Find the gate", language: "cpp", difficulty: "intermediate", competencies: ["programming.data-structures"], xp: 25,
      prompt: "The first line holds n and a target t. The second line holds n distinct gate power levels sorted ascending. Print the 0-based index of t, or -1 if it is not there. Use binary search.",
      starter: "#include <iostream>\n#include <vector>\nint main() {\n    int n, t;\n    std::cin >> n >> t;\n    return 0;\n}\n",
      examples: [{ input: "5 7\n1 3 5 7 9", expected: "3" }],
      hidden: [{ input: "1 4\n2", expected: "-1" }, { input: "6 1\n1 2 3 4 5 6", expected: "0" }, { input: "4 10\n2 4 6 8", expected: "-1" }, { input: "4 8\n2 4 6 8", expected: "3" }],
      solution: "#include <iostream>\n#include <vector>\nint main() {\n    int n, t;\n    std::cin >> n >> t;\n    std::vector<int> a(n);\n    for (auto& x : a) std::cin >> x;\n    int lo = 0, hi = n - 1;\n    while (lo <= hi) {\n        int mid = lo + (hi - lo) / 2;\n        if (a[mid] == t) { std::cout << mid << \"\\n\"; return 0; }\n        if (a[mid] < t) lo = mid + 1; else hi = mid - 1;\n    }\n    std::cout << -1 << \"\\n\";\n    return 0;\n}\n",
    },
    {
      id: "gh-java-xor-seal", stage: "the-trial-of-hashes", title: "Break the XOR seal", language: "java", difficulty: "intermediate", competencies: ["security.secure-coding"], xp: 25,
      prompt: "The first line holds a key k (0-255). The second line holds space-separated byte values. XOR each byte with k and print the resulting ASCII text.",
      starter: javaMain("        int k = in.nextInt();\n"),
      examples: [{ input: `42\n${xorBytes("Hello", 42).join(" ")}`, expected: "Hello" }],
      hidden: [{ input: `7\n${xorBytes("Seal broken", 7).join(" ")}`, expected: "Seal broken" }, { input: `200\n${xorBytes("S-rank", 200).join(" ")}`, expected: "S-rank" }],
      solution: javaMain("        int k = in.nextInt();\n        StringBuilder sb = new StringBuilder();\n        while (in.hasNextInt()) sb.append((char) (in.nextInt() ^ k));\n        System.out.println(sb);\n"),
    },
    {
      id: "gh-py-dungeon-bfs", stage: "dungeon-boss-raid", title: "Path to the boss room", language: "python", difficulty: "advanced", competencies: ["programming.data-structures", "programming.control-flow"], xp: 35,
      prompt: "The first line holds r and c. The next r lines are the dungeon map: S is the start, B the boss, # a wall and . open floor. Moving up, down, left or right costs one step. Print the fewest steps from S to B, or -1 if the boss cannot be reached.",
      starter: "r, c = map(int, input().split())\ngrid = [input() for _ in range(r)]\n",
      examples: [{ input: "3 3\nS.#\n.#B\n...", expected: "5" }],
      hidden: [{ input: "1 2\nSB", expected: "1" }, { input: "3 3\nS#.\n##.\n..B", expected: "-1" }, { input: "2 4\nS..B\n####", expected: "3" }],
      solution: "from collections import deque\nr, c = map(int, input().split())\ngrid = [input() for _ in range(r)]\nstart = next((i, j) for i in range(r) for j in range(c) if grid[i][j] == 'S')\nq = deque([(start[0], start[1], 0)])\nseen = {start}\nans = -1\nwhile q:\n    i, j, d = q.popleft()\n    if grid[i][j] == 'B':\n        ans = d\n        break\n    for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):\n        ni, nj = i + di, j + dj\n        if 0 <= ni < r and 0 <= nj < c and grid[ni][nj] != '#' and (ni, nj) not in seen:\n            seen.add((ni, nj))\n            q.append((ni, nj, d + 1))\nprint(ans)\n",
    },
    {
      id: "gh-py-failed-logins", stage: "hunter-association-logs", title: "Flag the brute-forcer", language: "python", difficulty: "intermediate", competencies: ["programming.data-structures", "security.authentication"], xp: 20,
      prompt: "The first line is n, then n Association log lines follow, each `<user> OK` or `<user> FAIL`. Print the user with the most FAIL lines (ties go to the user whose first FAIL came earliest), or NONE if nobody failed.",
      starter: "n = int(input())\nlines = [input().split() for _ in range(n)]\n",
      examples: [{ input: "4\nmira OK\nkai FAIL\nghost FAIL\nghost FAIL", expected: "ghost" }],
      hidden: [{ input: "2\nmira OK\njun OK", expected: "NONE" }, { input: "4\nkai FAIL\nrook FAIL\nrook OK\nkai OK", expected: "kai" }, { input: "5\na FAIL\nb FAIL\nb FAIL\na OK\nb OK", expected: "b" }],
      solution: "n = int(input())\nlines = [input().split() for _ in range(n)]\nfails = {}\nfor user, status in lines:\n    if status == 'FAIL':\n        fails[user] = fails.get(user, 0) + 1\nprint(max(fails, key=fails.get) if fails else 'NONE')\n",
    },
    {
      id: "gh-cpp-mana-pool", stage: "the-penalty-zone", title: "Mana pool", language: "cpp", difficulty: "intermediate", competencies: ["programming.control-flow"], xp: 20,
      prompt: "You start with M mana (max M) and regenerate R mana at the start of every turn, capped at M. Each of the n skills you cast in order costs some mana. Read M R n on one line, then n costs. Print how many skills you cast before the first one you cannot afford.",
      starter: "#include <iostream>\nint main() {\n  long long m, r, n;\n  std::cin >> m >> r >> n;\n}\n",
      examples: [{ input: "10 2 4\n5 5 3 8", expected: "3" }],
      hidden: [{ input: "5 5 3\n5 5 5", expected: "3" }, { input: "3 0 2\n4 1", expected: "0" }, { input: "10 3 5\n6 6 6 6 6", expected: "2" }],
      solution: "#include <iostream>\nint main() {\n  long long m, r, n;\n  std::cin >> m >> r >> n;\n  long long mana = m, cast = 0;\n  for (long long i = 0; i < n; i++) {\n    long long c;\n    std::cin >> c;\n    if (i > 0) mana = std::min(m, mana + r);\n    if (c > mana) break;\n    mana -= c;\n    cast++;\n  }\n  std::cout << cast << std::endl;\n}\n",
    },
    {
      id: "gh-js-shadow-army", stage: "the-final-level-up", title: "Raise the shadow army", language: "javascript", difficulty: "advanced", competencies: ["programming.data-structures"], xp: 35,
      prompt: "The first line is n, then n defeated enemies follow as `<name> <power>`. You can raise at most 3 shadows. Print the names of the 3 strongest, strongest first, separated by spaces (ties keep input order). If fewer than 3 enemies, raise them all.",
      starter: "const [n, ...rows] = require('fs').readFileSync(0, 'utf8').trim().split('\\n');\n",
      examples: [{ input: "4\nigris 90\ntank 70\niron 85\nkaisel 60", expected: "igris iron tank" }],
      hidden: [{ input: "1\nberu 99", expected: "beru" }, { input: "4\na 5\nb 9\nc 9\nd 1", expected: "b c a" }, { input: "3\nx 1\ny 2\nz 3", expected: "z y x" }],
      solution: "const [n, ...rows] = require('fs').readFileSync(0, 'utf8').trim().split('\\n');\nconst army = rows.map((r) => r.trim().split(/\\s+/)).map(([name, p]) => ({ name, p: Number(p) }));\nconsole.log(army.sort((a, b) => b.p - a.p).slice(0, 3).map((s) => s.name).join(' '));\n",
    },
    {
      id: "gh-js-hunter-rank", stage: "the-final-level-up", title: "Rank re-evaluation", language: "javascript", difficulty: "intermediate", competencies: ["programming.control-flow"], xp: 25,
      prompt: "Read four stats on one line: strength, agility, sense, vitality. Add them up and print the rank: S if the total is at least 400, A at least 300, B at least 200, C at least 120, D at least 60, otherwise E.",
      starter: "const [str, agi, sen, vit] = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\n",
      examples: [{ input: "100 100 100 100", expected: "S" }],
      hidden: [{ input: "10 10 10 10", expected: "E" }, { input: "75 75 75 75", expected: "A" }, { input: "50 50 50 50", expected: "B" }, { input: "50 50 50 49", expected: "C" }, { input: "15 15 15 15", expected: "D" }, { input: "30 30 30 29", expected: "D" }],
      solution: "const [str, agi, sen, vit] = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\nconst t = str + agi + sen + vit;\nconsole.log(t >= 400 ? 'S' : t >= 300 ? 'A' : t >= 200 ? 'B' : t >= 120 ? 'C' : t >= 60 ? 'D' : 'E');\n",
    },
  ],
  ctfs: [
    ctf("gh-ctf-status-window", "e-rank-awakening", "Status window", "misc", "beginner", "Your first status window shows a hidden title. It is base64 encoded.", "status.txt",
      log("[ STATUS ]", "NAME: ????    RANK: E    LEVEL: 1", "HP: 100/100    MP: 10/10", `TITLE: ${b64("RSH{the_weakest_hunter_rises}")}`), "RSH{the_weakest_hunter_rises}", 15),
    ctf("gh-ctf-daily-log", "the-daily-quest", "Backwards training log", "misc", "beginner", "Your training log for day 30 was written backwards by a tired hand.", "training.log",
      log("day 28: push-ups 100 / sit-ups 100 / squats 100 / run 10 km", "day 29: push-ups 100 / sit-ups 100 / squats 100 / run 10 km", `day 30: ${[..."RSH{no_rest_days}"].reverse().join("")}`), "RSH{no_rest_days}", 15),
    ctf("gh-ctf-gate-rune", "system-messages", "Rune on the gate wall", "crypto", "beginner", "A rune carved into the gate wall is a string of hex.", "rune.txt", `rune: ${hex("RSH{runes_are_just_hex}")}\n`, "RSH{runes_are_just_hex}", 20),
    ctf("gh-ctf-binary-sigils", "system-messages", "Binary sigils", "crypto", "beginner", "Each sigil is one 8-bit ASCII character.", "sigils.txt",
      `${[...Buffer.from("RSH{bits_all_the_way_down}")].map((c) => c.toString(2).padStart(8, "0")).join(" ")}\n`, "RSH{bits_all_the_way_down}", 20),
    ctf("gh-ctf-penalty-note", "the-penalty-zone", "Note in the sand", "crypto", "beginner", "A note half-buried in the Penalty Zone was ROT13'd.", "note.txt", `note: ${shift("RSH{escape_the_penalty_zone}", 13)}\n`, "RSH{escape_the_penalty_zone}", 20),
    ctf("gh-ctf-midnight-login", "hunter-association-logs", "Midnight login", "forensics", "intermediate", "Guild hunters only log in between 08:00 and 18:00. Exactly one successful login happened outside those hours. The flag is RSH{<that username>}.", "association-auth.log",
      log("08:02:11 LOGIN OK   user=mira", "08:15:40 LOGIN FAIL user=kai", "08:15:52 LOGIN OK   user=kai", "11:47:03 LOGIN OK   user=rook", "03:14:07 LOGIN OK   user=ghost_hunter_77", "03:16:29 LOGIN FAIL user=mira", "17:58:00 LOGIN OK   user=jun"), "RSH{ghost_hunter_77}", 30),
    ctf("gh-ctf-traversal", "hunter-association-logs", "Climbing out of the folder", "forensics", "intermediate", "One request in the access log tries path traversal. Its `note` parameter carries the flag, percent-encoded.", "access.log",
      log("GET /raids?id=12 200", "GET /files?name=report.pdf 200", `GET /files?name=..%2F..%2Fvault%2Fkeys&note=${encodeURIComponent("RSH{dot_dot_slash_detected}")} 403`, "GET /health 200"), "RSH{dot_dot_slash_detected}", 30),
    ctf("gh-ctf-forged-cookie", "the-traitor-in-the-raid", "The forged pass", "web", "intermediate", "The traitor's guild pass is a cookie holding base64 JSON. Decode it.", "cookie.txt",
      `guild_pass=${b64(JSON.stringify({ user: "vale", rank: "S", note: "RSH{rank_is_server_side}" }))}\n`, "RSH{rank_is_server_side}", 30),
    ctf("gh-ctf-unsigned-token", "the-traitor-in-the-raid", "The unsigned token", "web", "intermediate", "A raid-leader token was captured. Its header says alg none. Decode the payload (base64url).", "token.txt", `Authorization: Bearer ${jwtHeader}.${jwtPayload}.\n`, "RSH{alg_none_is_no_signature}", 35),
    ctf("gh-ctf-sorted-gates", "rank-sorting", "Gates out of order", "misc", "beginner", "The gate list was shuffled. Sort by seq and read the sigils in order.", "gates.txt", log(...sortedGates), sortedGatesFlag, 20),
    ctf("gh-ctf-xor-seal", "the-trial-of-hashes", "The single-byte seal", "crypto", "intermediate", "The vault note was XORed with one secret byte and written as hex. You know it starts with RSH{.", "seal.hex",
      `${Buffer.from(xorBytes("RSH{single_byte_xor_breaks}", 0x5a)).toString("hex")}\n`, "RSH{single_byte_xor_breaks}", 35),
    ctf("gh-ctf-hash-ledger", "the-trial-of-hashes", "The guild master's PIN", "crypto", "intermediate", "The vault PIN is a 4-digit number stored as an unsalted SHA-256 hash. Crack it offline. The flag is RSH{<pin>}.", "ledger.txt",
      log("vault_owner: guild_master", "pin_format: 4 digits (0000-9999)", `pin_sha256: ${pinHash}`), `RSH{${pin}}`, 35),
    ctf("gh-ctf-boss-layers", "dungeon-boss-raid", "Layers of the boss room", "crypto", "advanced", "The boss room door is sealed in three layers: base64 outside, then hex, then ROT13. Peel them in order.", "door.txt",
      `${b64(hex(shift("RSH{peel_every_layer}", 13)))}\n`, "RSH{peel_every_layer}", 45),
    ctf("gh-ctf-basic-auth", "the-final-level-up", "The Warden's credentials", "forensics", "advanced", "A captured HTTP request to the throne room uses Basic auth over plain HTTP. The password is the flag.", "request.http",
      log("GET /throne HTTP/1.1", "Host: gate-zero.local", `Authorization: Basic ${b64("warden:RSH{basic_auth_is_plaintext}")}`, "User-Agent: interface/1.0"), "RSH{basic_auth_is_plaintext}", 40),
    ctf("gh-ctf-final-words", "the-final-level-up", "The Warden's final words", "misc", "intermediate", "The Warden's last message hides an acrostic. Take the first letter of every line, lowercase, and wrap it in RSH{}.", "final-words.txt", log(...acrostic), "RSH{nolimit}", 30),
  ],
  sideQuests: [
    { id: "gh-sq-status", title: "Check your status", summary: "Decode the hidden title in your first status window.", type: "ctf", target: "gh-ctf-status-window", xp: 10, prereq: null },
    { id: "gh-sq-daily", title: "Daily Quest: show up", summary: "Report your training numbers to the Interface.", type: "coding", target: "gh-py-daily-quest", xp: 10, prereq: null },
    { id: "gh-sq-levelup", title: "Spend your XP", summary: "Work out what level all that training bought you.", type: "coding", target: "gh-js-level-up", xp: 12, prereq: { kind: "after", target: "gh-py-daily-quest", type: "coding" } },
    { id: "gh-sq-sigils", title: "Read the sigils", summary: "Decode binary sigils from a low-rank gate.", type: "ctf", target: "gh-ctf-binary-sigils", xp: 12, prereq: { kind: "after", target: "gh-ctf-gate-rune", type: "ctf" } },
    { id: "gh-sq-penalty", title: "Outlast the sand", summary: "Track HP through the Penalty Zone in C.", type: "coding", target: "gh-c-penalty-waves", xp: 15, prereq: { kind: "level", level: 1 } },
    { id: "gh-sq-midnight", title: "Who logged in at 3 a.m.?", summary: "Find the off-hours login in the Association logs.", type: "ctf", target: "gh-ctf-midnight-login", xp: 20, prereq: { kind: "level", level: 1 } },
    { id: "gh-sq-token", title: "Forge-proof the raid", summary: "Expose the unsigned raid-leader token.", type: "ctf", target: "gh-ctf-unsigned-token", xp: 25, prereq: { kind: "after", target: "gh-ctf-forged-cookie", type: "ctf" } },
    { id: "gh-sq-ledger", title: "Crack the guild vault", summary: "Brute-force a 4-digit PIN hash offline.", type: "ctf", target: "gh-ctf-hash-ledger", xp: 25, prereq: { kind: "level", level: 2 } },
    { id: "gh-sq-rankboard", title: "Post the rankings", summary: "Sort the hunter roster in Java.", type: "coding", target: "gh-java-rank-board", xp: 20, prereq: { kind: "level", level: 2 } },
    { id: "gh-sq-bfs", title: "Map the dungeon", summary: "Shortest path to the boss room with BFS.", type: "coding", target: "gh-py-dungeon-bfs", xp: 30, prereq: { kind: "level", level: 3 } },
    { id: "gh-sq-layers", title: "Open the boss door", summary: "Peel three layers of encoding off the boss room seal.", type: "ctf", target: "gh-ctf-boss-layers", xp: 30, prereq: { kind: "after", target: "gh-py-dungeon-bfs", type: "coding" } },
    { id: "gh-sq-final", title: "Hear the Warden out", summary: "Find the message hidden in the Warden's last words.", type: "ctf", target: "gh-ctf-final-words", xp: 35, prereq: { kind: "level", level: 3 } },
  ],
  sideQuestBrief: "Optional gate. The Interface marks it as a side quest: open the linked trial, clear it, and claim the reward. The main story never waits on this.",
};
