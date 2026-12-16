export type QuizDifficulty = "Core" | "Interview" | "Tricky";

export interface QuizQuestion {
  id: string;
  trackId: string;
  prepItemId: string;
  topic: string;
  difficulty: QuizDifficulty;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface QuizHistoryEntry {
  id: string;
  modeLabel: string;
  score: number;
  total: number;
  accuracy: number;
  durationSec: number;
  completedAt: string;
}

export interface QuizStorageState {
  weakQuestionIds: string[];
  masteredQuestionIds: string[];
  streakDays: number;
  lastQuizDate: string | null;
  history: QuizHistoryEntry[];
  customQuestions: QuizQuestion[];
}

export const QUIZ_STORAGE_KEY = "proofum_quiz_state";

export const DEFAULT_QUIZ_STATE: QuizStorageState = {
  weakQuestionIds: [],
  masteredQuestionIds: [],
  streakDays: 0,
  lastQuizDate: null,
  history: [],
  customQuestions: [],
};

export const QUIZ_BANK: QuizQuestion[] = [
  // ==================== DSA CORE PATTERNS (dsa-1 .. dsa-12) ====================
  {
    id: "q-dsa-1",
    trackId: "dsa-core",
    prepItemId: "dsa-1",
    topic: "Sliding Window",
    difficulty: "Interview",
    prompt:
      "When can a variable-size sliding window safely shrink from the left in O(n) to find a subarray with sum >= K?",
    options: [
      "Only when all array elements are non-negative",
      "Only when the array is sorted in ascending order",
      "For any integer array, including negative numbers",
      "Only when K is a power of two",
    ],
    correctIndex: 0,
    explanation:
      "Shrinking from the left requires monotonicity: expanding never decreases the sum and shrinking never increases it. Negative numbers break that guarantee, requiring prefix sums + hash map or a monotonic deque.",
  },
  {
    id: "q-dsa-2",
    trackId: "dsa-core",
    prepItemId: "dsa-2",
    topic: "Hashing",
    difficulty: "Core",
    prompt:
      "Grouping N lowercase strings (max length K) into anagrams using a 26-count frequency signature as the map key runs in:",
    options: [
      "O(N * K log K)",
      "O(N * K)",
      "O(N^2 * K)",
      "O(N log N + K)",
    ],
    correctIndex: 1,
    explanation:
      "Counting character frequencies takes O(K) per string and building a fixed 26-slot key takes O(1) extra work—beating the O(N * K log K) cost of sorting each string.",
  },
  {
    id: "q-dsa-3",
    trackId: "dsa-core",
    prepItemId: "dsa-3",
    topic: "Prefix & Diff Arrays",
    difficulty: "Interview",
    prompt:
      "You receive Q range-add queries [L, R, +val] on an array of size N and only need the final array afterward. Which approach runs in O(N + Q)?",
    options: [
      "Update every index from L to R on each query",
      "Sort all queries by L and merge intervals",
      "Apply diff[L] += val and diff[R + 1] -= val, then run one prefix sum pass",
      "Maintain a min-heap of active updates",
    ],
    correctIndex: 2,
    explanation:
      "A difference array turns each range update into two O(1) boundary edits. One final O(N) prefix-sum sweep reconstructs the updated array.",
  },
  {
    id: "q-dsa-4",
    trackId: "dsa-core",
    prepItemId: "dsa-4",
    topic: "Binary Search",
    difficulty: "Core",
    prompt:
      "To apply Binary Search on the Answer Space (like Koko Eating Bananas), what condition must the feasibility check f(x) satisfy?",
    options: [
      "The input array must already be sorted",
      "f(x) must be monotonic: once it flips false -> true (or true -> false), it never flips back",
      "The answer space must contain fewer than 10^4 values",
      "f(x) must run in O(1) time",
    ],
    correctIndex: 1,
    explanation:
      "Binary search discards half the search space only because f(x) splits the range into a clean prefix of false values and suffix of true values (or vice versa).",
  },
  {
    id: "q-dsa-5",
    trackId: "dsa-core",
    prepItemId: "dsa-5",
    topic: "Monotonic Stack",
    difficulty: "Interview",
    prompt:
      "When scanning left-to-right to compute the Next Greater Element for every array item in O(n), what order does the stack maintain?",
    options: [
      "Strictly increasing from bottom to top",
      "Decreasing from bottom to top, popping smaller elements when a larger value arrives",
      "Sorted by index parity (even indices then odd)",
      "Alternating min and max elements",
    ],
    correctIndex: 1,
    explanation:
      "Elements waiting for a greater value stay in decreasing order on the stack. As soon as a larger element arrives, it resolves and pops every smaller waiting element in O(n) amortized time.",
  },
  {
    id: "q-dsa-6",
    trackId: "dsa-core",
    prepItemId: "dsa-6",
    topic: "Linked Lists",
    difficulty: "Tricky",
    prompt:
      "In Floyd's cycle detection, after slow and fast pointers collide inside a linked list cycle, how do you locate the cycle's entry node in O(1) space?",
    options: [
      "Reverse the linked list starting from the collision node",
      "Advance fast by 2 more steps and return fast",
      "Reset one pointer to head and move both pointers 1 step at a time until they meet",
      "You cannot find the entry node without a HashSet",
    ],
    correctIndex: 2,
    explanation:
      "By modular distance math, the distance from head to the cycle entry equals the distance from the collision point to the cycle entry (modulo cycle length), so advancing both by 1 step meets exactly at the start.",
  },
  {
    id: "q-dsa-7",
    trackId: "dsa-core",
    prepItemId: "dsa-7",
    topic: "Trees",
    difficulty: "Core",
    prompt:
      "Why is BFS typically preferred over plain DFS when finding the minimum depth (shortest root-to-leaf path) of a binary tree?",
    options: [
      "BFS always uses O(1) memory on balanced trees",
      "BFS explores level by level and stops immediately at the first leaf found",
      "DFS cannot visit leaf nodes in a binary tree",
      "BFS avoids checking null child pointers",
    ],
    correctIndex: 1,
    explanation:
      "Because BFS visits nodes in increasing order of depth, the very first leaf dequeued is guaranteed to be at minimum depth—avoiding full exploration of deep branches.",
  },
  {
    id: "q-dsa-8",
    trackId: "dsa-core",
    prepItemId: "dsa-8",
    topic: "Graphs",
    difficulty: "Interview",
    prompt:
      "Under which graph condition can Dijkstra's algorithm return an incorrect shortest path?",
    options: [
      "When the graph is directed and contains cycles of positive weight",
      "When the graph is disconnected",
      "When the graph contains negative edge weights",
      "When multiple edges exist between two vertices",
    ],
    correctIndex: 2,
    explanation:
      "Dijkstra greedily locks in the smallest unvisited distance assuming future edges cannot reduce it. Negative edge weights invalidate that assumption (use Bellman-Ford instead).",
  },
  {
    id: "q-dsa-9",
    trackId: "dsa-core",
    prepItemId: "dsa-9",
    topic: "Heaps",
    difficulty: "Core",
    prompt:
      "What is the cleanest heap setup to track the K-th largest element in a stream of N numbers in O(N log K) time and O(K) space?",
    options: [
      "A max-heap of size K",
      "A min-heap of size K (root holds the K-th largest)",
      "A max-heap of size N",
      "Two stacks sorted on every insert",
    ],
    correctIndex: 1,
    explanation:
      "Keeping the K largest numbers seen so far inside a min-heap means the smallest among them—the heap root—is always the K-th largest element overall.",
  },
  {
    id: "q-dsa-10",
    trackId: "dsa-core",
    prepItemId: "dsa-10",
    topic: "Backtracking",
    difficulty: "Tricky",
    prompt:
      "When generating unique subsets from nums = [1, 2, 2], how do you prevent duplicate subsets without storing serialized arrays in a Set?",
    options: [
      "Skip nums[i] whenever nums[i] === nums[i - 1] globally",
      "Sort nums first, then skip nums[i] if i > start && nums[i] === nums[i - 1] at the same recursion level",
      "Remove all duplicates from nums before backtracking",
      "Run DFS in reverse index order",
    ],
    correctIndex: 1,
    explanation:
      "Sorting groups duplicates together. Checking i > start skips choosing the same value twice at the same tree depth while still allowing [2, 2] across different depths.",
  },
  {
    id: "q-dsa-11",
    trackId: "dsa-core",
    prepItemId: "dsa-11",
    topic: "Dynamic Programming",
    difficulty: "Tricky",
    prompt:
      "In space-optimized 1D 0/1 Knapsack (dp[w]), why must the inner capacity loop iterate backward from W down to weight[i]?",
    options: [
      "To avoid array-out-of-bounds checks",
      "Because backward loops are faster in CPU caches",
      "To read previous-row states and ensure each item is picked at most once",
      "To allow picking the same item multiple times",
    ],
    correctIndex: 2,
    explanation:
      "Iterating forward reuses values already updated with the current item (which solves Unbounded Knapsack). Iterating backward ensures dp[w - weight[i]] still reflects the previous item row.",
  },
  {
    id: "q-dsa-12",
    trackId: "dsa-core",
    prepItemId: "dsa-12",
    topic: "Greedy",
    difficulty: "Core",
    prompt:
      "To schedule the maximum number of non-overlapping meetings from a list of [start, end] intervals, how should you sort them first?",
    options: [
      "By earliest start time",
      "By shortest duration (end - start)",
      "By earliest end time",
      "By latest start time",
    ],
    correctIndex: 2,
    explanation:
      "Always picking the compatible meeting that finishes earliest leaves the largest remaining time window for future meetings—a classic greedy exchange-argument proof.",
  },

  // ==================== CORE CS, LINUX & SYSTEMS (cs-1 .. cs-8) ====================
  {
    id: "q-cs-1",
    trackId: "core-cs",
    prepItemId: "cs-1",
    topic: "OS",
    difficulty: "Core",
    prompt:
      "Which of the following is NOT one of the four Coffman conditions required for a deadlock to occur?",
    options: [
      "Mutual Exclusion",
      "Hold and Wait",
      "Preemption of resources",
      "Circular Wait",
    ],
    correctIndex: 2,
    explanation:
      "Deadlock requires NO Preemption (resources cannot be forcibly taken away), alongside Mutual Exclusion, Hold and Wait, and Circular Wait. Allowing preemption actually breaks deadlocks.",
  },
  {
    id: "q-cs-2",
    trackId: "core-cs",
    prepItemId: "cs-2",
    topic: "OS Memory",
    difficulty: "Core",
    prompt:
      "Why does missing a base case in recursion fail with a Stack Overflow long before your machine runs out of RAM?",
    options: [
      "Recursion allocates objects only on disk swap",
      "Each call frame grows a fixed-size per-thread call stack, which hits its limit quickly",
      "The garbage collector pauses forever during recursion",
      "Heap memory cannot store integer parameters",
    ],
    correctIndex: 1,
    explanation:
      "Every nested function call pushes a return address and local variables onto a thread's bounded call stack (often 1–8 MB), exhausting it well before system RAM/heap is full.",
  },
  {
    id: "q-cs-3",
    trackId: "core-cs",
    prepItemId: "cs-3",
    topic: "DBMS",
    difficulty: "Interview",
    prompt:
      "What is the primary trade-off of adding B-Tree indexes to five columns on a write-heavy SQL table?",
    options: [
      "Reads get slower while inserts get faster",
      "Filtered SELECTs speed up, but INSERT/UPDATE/DELETE slow down and storage grows",
      "ACID transactions are automatically disabled",
      "Joins stop working on indexed columns",
    ],
    correctIndex: 1,
    explanation:
      "Every write that changes an indexed column must update and rebalance each corresponding B-Tree index, increasing write latency and disk usage in exchange for fast logarithmic reads.",
  },
  {
    id: "q-cs-4",
    trackId: "core-cs",
    prepItemId: "cs-4",
    topic: "Networks",
    difficulty: "Core",
    prompt:
      "Which HTTP status code should an API return when a client exceeds its rate limit?",
    options: [
      "403 Forbidden",
      "409 Conflict",
      "429 Too Many Requests",
      "502 Bad Gateway",
    ],
    correctIndex: 2,
    explanation:
      "429 Too Many Requests signals rate-limiting (often paired with a Retry-After header). 403 indicates authorization failure, 409 indicates state conflict, and 502 indicates an upstream gateway error.",
  },
  {
    id: "q-cs-5",
    trackId: "core-cs",
    prepItemId: "cs-5",
    topic: "Git",
    difficulty: "Interview",
    prompt:
      "What happens when you run `git pull --rebase origin main` instead of a standard merge pull?",
    options: [
      "It deletes your local unpushed commits permanently",
      "It replays your local commits on top of origin/main with new commit hashes for a linear history",
      "It creates an empty merge commit even with no changes",
      "It pushes local commits to GitHub automatically",
    ],
    correctIndex: 1,
    explanation:
      "Rebase re-applies your local commits cleanly on top of the latest remote tip, avoiding noisy merge commits—never rebase commits that others have already pulled from a shared branch.",
  },
  {
    id: "q-cs-6",
    trackId: "core-cs",
    prepItemId: "cs-6",
    topic: "Linux",
    difficulty: "Core",
    prompt:
      "Your local server fails with `EADDRINUSE :::3000`. Which Linux command identifies the process listening on TCP port 3000?",
    options: [
      "ss -ltnp | grep 3000",
      "chmod 755 :3000",
      "df -h 3000",
      "cat /etc/resolv.conf | grep 3000",
    ],
    correctIndex: 0,
    explanation:
      "`ss -ltnp` lists listening (-l) TCP (-t) sockets with numeric ports (-n) and process info (-p), letting you immediately see which PID owns port 3000.",
  },
  {
    id: "q-cs-7",
    trackId: "core-cs",
    prepItemId: "cs-7",
    topic: "Security",
    difficulty: "Interview",
    prompt:
      "Why must secrets like NVIDIA_API_KEY or SUPABASE_SERVICE_ROLE_KEY never be prefixed with NEXT_PUBLIC_ in Next.js?",
    options: [
      "Next.js refuses to read NEXT_PUBLIC_ variables on Vercel",
      "NEXT_PUBLIC_ values are bundled into client-side JS and visible to anyone in browser DevTools",
      "NEXT_PUBLIC_ variables only work in CSS files",
      "They slow down static page caching",
    ],
    correctIndex: 1,
    explanation:
      "Next.js statically inlines NEXT_PUBLIC_ environment variables into browser JavaScript bundles. Secret keys must stay server-only inside Route Handlers or Server Actions.",
  },
  {
    id: "q-cs-8",
    trackId: "core-cs",
    prepItemId: "cs-8",
    topic: "Systems",
    difficulty: "Interview",
    prompt:
      "What is the main architectural trade-off of storing user data locally in browser localStorage instead of a server database?",
    options: [
      "localStorage requires paid cloud hosting per user",
      "Instant offline reads and zero auth/DB cost, traded against ~5 MB per-origin limits and no automatic cross-device sync",
      "localStorage encrypts data automatically across all browsers",
      "Server databases cannot store JSON data",
    ],
    correctIndex: 1,
    explanation:
      "Local-first storage gives zero latency, high privacy, and zero server bills, but stays tied to one browser profile (~5 MB quota) unless paired with JSON export/import or optional sync.",
  },
];
