export interface PrepItem {
  id: string;
  title: string;
  tag: string;
  hint: string;
}

export interface PrepTrack {
  id: string;
  name: string;
  subtitle: string;
  items: PrepItem[];
}

export const PREP_TRACKS: PrepTrack[] = [
  {
    id: "dsa-core",
    name: "DSA Core Patterns (High-ROI 12)",
    subtitle: "Master these 12 patterns instead of memorizing 500 random problems.",
    items: [
      { id: "dsa-1", title: "Two Pointers & Sliding Window (Fixed + Variable)", tag: "Arrays", hint: "Subarray sums, longest unique substring, container with most water." },
      { id: "dsa-2", title: "Hash Maps & Frequency Counting", tag: "Hashing", hint: "Two Sum, Group Anagrams, Top-K frequent elements." },
      { id: "dsa-3", title: "Prefix Sum & Difference Arrays", tag: "Arrays", hint: "Subarray sum equals K, range update queries in O(1)." },
      { id: "dsa-4", title: "Binary Search on Answer Space", tag: "Search", hint: "Koko eating bananas, ship packages within D days." },
      { id: "dsa-5", title: "Monotonic Stack & Queue", tag: "Stack", hint: "Next greater element, daily temperatures, largest rectangle." },
      { id: "dsa-6", title: "Fast & Slow Pointers (Linked Lists)", tag: "Linked List", hint: "Cycle detection, middle node, reverse in-place." },
      { id: "dsa-7", title: "BFS & DFS on Trees (LCA, Level Order, Height)", tag: "Trees", hint: "Iterative vs recursive traversal and space complexity." },
      { id: "dsa-8", title: "Graphs: Shortest Path (BFS / Dijkstra) & Topo Sort", tag: "Graphs", hint: "Course schedule, network delay, grid islands." },
      { id: "dsa-9", title: "Heaps / Priority Queues (Top-K & Merge K)", tag: "Heaps", hint: "Kth largest element, median from data stream." },
      { id: "dsa-10", title: "Backtracking (Subsets, Permutations, N-Queens)", tag: "Recursion", hint: "Draw the decision tree and prune invalid branches early." },
      { id: "dsa-11", title: "1D & 2D Dynamic Programming Basics", tag: "DP", hint: "House robber, coin change, LCS, 0/1 knapsack." },
      { id: "dsa-12", title: "Greedy & Interval Merging", tag: "Greedy", hint: "Merge intervals, meeting rooms, jump game." },
    ],
  },
  {
    id: "core-cs",
    name: "Core CS, Linux & System Defense",
    subtitle: "What technical interviewers actually ask after you finish coding.",
    items: [
      { id: "cs-1", title: "Process vs Thread, Deadlocks & Race Conditions", tag: "OS", hint: "Explain mutex vs semaphore and the 4 Coffman deadlock conditions." },
      { id: "cs-2", title: "Virtual Memory, Paging & Stack vs Heap", tag: "OS", hint: "Know why stack overflow happens vs heap fragmentation." },
      { id: "cs-3", title: "SQL Indexing (B-Tree), Joins & ACID Transactions", tag: "DBMS", hint: "Why indexes speed up reads but slow down writes." },
      { id: "cs-4", title: "HTTP/HTTPS, REST Status Codes, DNS & TCP 3-Way Handshake", tag: "Networks", hint: "Trace what happens when you open localhost or a live URL." },
      { id: "cs-5", title: "Git Rebase vs Merge, Cherry-Pick & CI/CD Workflows", tag: "Tooling", hint: "Be ready to explain how you resolve conflicts cleanly." },
      { id: "cs-6", title: "Linux Processes, Ports, Permissions (`chmod`, `ps`, `ss`)", tag: "Linux", hint: "Debugging port conflicts, background daemons, and env vars." },
      { id: "cs-7", title: "API Security: Env Vars, CORS, Rate Limits & Auth Tokens", tag: "Security", hint: "Why secrets belong on server routes, never in client JS." },
      { id: "cs-8", title: "Caching, Pagination & Basic System Trade-offs", tag: "Systems", hint: "Local-first storage vs server DB; SQL vs NoSQL trade-offs." },
    ],
  },
  {
    id: "hack-sprint",
    name: "24-Hour Hackathon Winning Playbook",
    subtitle: "How winning teams ship live demos instead of panicking at hour 23.",
    items: [
      { id: "hk-1", title: "Hour 0–2: Lock 1 Core User Flow (Cut 70% of extra features)", tag: "Scope", hint: "Judges remember 1 working magic moment, not 5 half-broken tabs." },
      { id: "hk-2", title: "Hour 2–4: Deploy Skeleton App Live Early", tag: "Deploy", hint: "Never deploy for the first time 15 minutes before submission." },
      { id: "hk-3", title: "Hour 4–14: Build End-to-End Working Vertical Slice", tag: "Build", hint: "Connect real input → real backend/hardware → visible output." },
      { id: "hk-4", title: "Hour 14–18: Add Fallback Data & Demo Reset Button", tag: "Demo Safety", hint: "Venue Wi-Fi will fail. Always have a 1-click sample/offline fallback." },
      { id: "hk-5", title: "Hour 18–21: Write Clean README + Architecture Diagram", tag: "Proof", hint: "Include screenshots, setup commands, and exact problem metrics." },
      { id: "hk-6", title: "Hour 21–23: Record 2-Minute Crisp Backup Demo Video", tag: "Pitch", hint: "Show the product working in the first 15 seconds—skip long intros." },
      { id: "hk-7", title: "Hour 23–24: Rehearse 60-Second Judge Q&A Defense", tag: "Defense", hint: "Run your own repo through GitHub-to-Griller in Judge Mode." },
    ],
  },
];
