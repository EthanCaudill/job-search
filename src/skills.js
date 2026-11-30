// Computer-science skill dictionary, used to read skills out of a resume and to match them in job postings.
// Each skill: [canonical name, kind, ...aliases]. The canonical name is also matched.
// kind sets the default weight: language/framework skills say the most about fit, concepts the least.

const KIND_WEIGHT = { lang: 8, framework: 9, mobile: 8, data: 7, db: 6, cloud: 5, devops: 5, test: 4, tool: 3, concept: 3 };

const LIST = [
  // Languages
  ['javascript', 'lang', 'js', 'ecmascript'], ['typescript', 'lang', 'ts'], ['python', 'lang'], ['java', 'lang'],
  ['c#', 'lang', 'csharp', 'c sharp'], ['c++', 'lang', 'cpp'], ['c', 'lang', 'c programming', 'ansi c', 'embedded c', 'c/c++'],
  ['go', 'lang', 'golang'], ['rust', 'lang'], ['ruby', 'lang'], ['php', 'lang'], ['kotlin', 'lang'], ['swift', 'lang'],
  ['scala', 'lang'], ['r', 'lang', 'r programming', 'rstudio'], ['sql', 'lang', 't-sql', 'tsql', 'pl/sql'], ['bash', 'lang', 'shell scripting', 'shell script'],
  ['powershell', 'lang'], ['html', 'lang', 'html5'], ['css', 'lang', 'css3'], ['sass', 'lang', 'scss'], ['dart', 'lang'],
  ['matlab', 'lang'], ['perl', 'lang'], ['elixir', 'lang'], ['haskell', 'lang'], ['lua', 'lang'], ['objective-c', 'lang', 'objective c'],
  ['assembly', 'lang', 'x86 assembly', 'arm assembly'], ['solidity', 'lang'], ['graphql', 'lang'],
  // Web / backend frameworks
  ['react', 'framework', 'react.js', 'reactjs'], ['angular', 'framework', 'angularjs'], ['vue', 'framework', 'vue.js', 'vuejs'],
  ['svelte', 'framework', 'sveltekit'], ['next.js', 'framework', 'nextjs'], ['nuxt', 'framework', 'nuxt.js'], ['node.js', 'framework', 'node', 'nodejs'],
  ['express.js', 'framework', 'expressjs'], ['nestjs', 'framework', 'nest.js'], ['django', 'framework'], ['flask', 'framework'],
  ['fastapi', 'framework'], ['spring boot', 'framework', 'springboot', 'spring framework', 'spring mvc'], ['.net', 'framework', 'dotnet', 'asp.net', '.net core', 'asp.net core'],
  ['blazor', 'framework'], ['entity framework', 'framework', 'ef core'], ['laravel', 'framework'], ['symfony', 'framework'],
  ['ruby on rails', 'framework', 'rails'], ['jquery', 'framework'], ['tailwind', 'framework', 'tailwindcss', 'tailwind css'],
  ['bootstrap', 'framework'], ['redux', 'framework'], ['trpc', 'framework'], ['prisma', 'framework'], ['hibernate', 'framework'],
  ['gin', 'framework'], ['phoenix framework', 'framework', 'phoenix liveview'], ['qt', 'framework'], ['unity', 'framework'], ['unreal engine', 'framework', 'unreal'],
  ['electron', 'framework'], ['wordpress', 'framework'],
  // Mobile
  ['ios', 'mobile'], ['android', 'mobile'], ['swiftui', 'mobile'], ['jetpack compose', 'mobile'], ['react native', 'mobile'],
  ['flutter', 'mobile'], ['xamarin', 'mobile'], ['.net maui', 'mobile', 'maui'],
  // Data / AI
  ['machine learning', 'data', 'ml'], ['deep learning', 'data'], ['pytorch', 'data'], ['tensorflow', 'data'], ['keras', 'data'],
  ['scikit-learn', 'data', 'sklearn', 'scikit learn'], ['pandas', 'data'], ['numpy', 'data'], ['spark', 'data', 'pyspark', 'apache spark'],
  ['hadoop', 'data'], ['airflow', 'data', 'apache airflow'], ['dbt', 'data'], ['kafka', 'data', 'apache kafka'], ['etl', 'data'],
  ['tableau', 'data'], ['power bi', 'data', 'powerbi'], ['llm', 'data', 'llms', 'large language model', 'large language models'],
  ['openai api', 'data', 'openai'], ['langchain', 'data'], ['rag', 'data', 'retrieval augmented generation', 'retrieval-augmented generation'],
  ['nlp', 'data', 'natural language processing'], ['computer vision', 'data', 'opencv'], ['ocr', 'data'], ['jupyter', 'data'],
  ['data structures', 'concept'], ['algorithms', 'concept'],
  // Databases
  ['mysql', 'db'], ['postgresql', 'db', 'postgres'], ['sql server', 'db', 'mssql', 'microsoft sql server'], ['oracle', 'db', 'oracle database'],
  ['sqlite', 'db'], ['mongodb', 'db', 'mongo'], ['redis', 'db'], ['elasticsearch', 'db', 'opensearch'], ['dynamodb', 'db'],
  ['cassandra', 'db'], ['firebase', 'db', 'firestore'], ['supabase', 'db'], ['snowflake', 'db'], ['bigquery', 'db'],
  // Cloud / DevOps
  ['aws', 'cloud', 'amazon web services', 'ec2', 's3', 'lambda'], ['azure', 'cloud', 'microsoft azure'], ['gcp', 'cloud', 'google cloud', 'google cloud platform'],
  ['docker', 'devops'], ['kubernetes', 'devops', 'k8s'], ['terraform', 'devops'], ['ansible', 'devops'], ['jenkins', 'devops'],
  ['github actions', 'devops'], ['gitlab ci', 'devops'], ['ci/cd', 'devops', 'cicd', 'continuous integration'], ['linux', 'devops', 'unix', 'ubuntu'],
  ['nginx', 'devops'], ['serverless', 'cloud'], ['vercel', 'cloud'], ['heroku', 'cloud'], ['microservices', 'concept'],
  // Testing
  ['unit testing', 'test', 'unit test', 'unit tests'], ['jest', 'test'], ['vitest', 'test'], ['pytest', 'test'], ['junit', 'test'],
  ['phpunit', 'test'], ['selenium', 'test'], ['cypress', 'test'], ['playwright', 'test'], ['tdd', 'test', 'test-driven development'],
  // Tools / concepts
  ['git', 'tool', 'github', 'gitlab', 'bitbucket'], ['rest api', 'concept', 'restful', 'rest apis', 'restful api'],
  ['api', 'concept', 'apis'], ['agile', 'concept', 'scrum', 'kanban'], ['jira', 'tool'], ['figma', 'tool'], ['webpack', 'tool'], ['vite', 'tool'],
  ['npm', 'tool'], ['oop', 'concept', 'object-oriented', 'object oriented programming'], ['full stack', 'concept', 'full-stack', 'fullstack'],
  ['backend', 'concept', 'back-end', 'back end'], ['frontend', 'concept', 'front-end', 'front end'], ['saas', 'concept'],
  ['multi-tenant', 'concept', 'multitenant', 'multi tenant'], ['cybersecurity', 'concept', 'infosec', 'application security'],
  ['networking', 'concept', 'tcp/ip'], ['oauth', 'concept', 'oauth2', 'jwt'], ['websockets', 'concept', 'websocket'],
  ['code review', 'concept'], ['mcp', 'concept', 'model context protocol'],
];

export const SKILLS = Object.fromEntries(LIST.map(([name, kind, ...aliases]) => [name, { kind, aliases: [name, ...aliases] }]));

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cache = new Map();
/** One regex for a skill and its aliases, with word-ish boundaries ("c" won't match inside "react"). */
export function skillRegex(name, flags = 'i') {
  const key = name + flags;
  if (!cache.has(key)) {
    // Bare "c", "r" and "go" are too ambiguous in postings ("C-suite", "R&D", "go-to"); use their long forms.
    const alts = (SKILLS[name]?.aliases || [name]).filter((a) => !(['c', 'r', 'go'].includes(name) && a === name)).map(esc).sort((a, b) => b.length - a.length).join('|');
    cache.set(key, new RegExp(`(^|[^a-z0-9+#.])(?:${alts})(?![a-z0-9+#])`, flags));
  }
  return cache.get(key);
}

// One-letter / ambiguous names that need context to count in a resume ("C" in "C. Smith" or "Go" in "go-getter").
const STRICT = { c: /(^|[^a-z0-9])(c programming|ansi c|embedded c|c\/c\+\+|c,\s*c\+\+|c and c\+\+)(?![a-z0-9])|\bC(?=\s*(,|\/|and)\s*C\+\+)/i, r: /(^|[^A-Za-z0-9])([Rr] programming|R[Ss]tudio)(?![A-Za-z0-9])|\bR(?=,\s*(Python|SQL|SAS|MATLAB))|(Python|SQL|SAS|MATLAB),\s*R\b/, go: /(^|[^A-Za-z0-9])([Gg]olang|[Gg]o \([Gg]olang\))(?![A-Za-z0-9])|\bGo(?=,|\s*\/|\s+programming)|(,\s*|\/)Go\b/ };

/**
 * Read skills out of resume text. Returns {skill: weight 1–10}, strongest first.
 * Weight = kind weight scaled by how often it's mentioned (once ×0.7, twice ×0.85, 3+ ×1).
 */
export function skillsFromText(text = '') {
  const out = [];
  for (const [name, { kind }] of Object.entries(SKILLS)) {
    let n;
    if (STRICT[name]) n = (text.match(new RegExp(STRICT[name].source, STRICT[name].flags.replace('g', '') + 'g')) || []).length;
    else n = (text.match(skillRegex(name, 'gi')) || []).length;
    if (!n) continue;
    const w = Math.round(KIND_WEIGHT[kind] * (n >= 3 ? 1 : n === 2 ? 0.85 : 0.7));
    out.push([name, Math.max(1, Math.min(10, w))]);
  }
  out.sort((a, b) => b[1] - a[1]);
  return Object.fromEntries(out);
}

/** A GPA written on the resume, e.g. "GPA: 3.4/4.0" -> 3.4, or null. */
export function gpaFromText(text = '') {
  const m = text.match(/\bgpa\b[^0-9\n]{0,15}([0-4]\.\d{1,2})|([0-4]\.\d{1,2})\s*(?:\/\s*4(?:\.0+)?)?\s*(?:cumulative\s+|overall\s+)?gpa\b/i);
  return m ? parseFloat(m[1] || m[2]) : null;
}

/** Search phrases built from the strongest language/framework skills, e.g. "laravel developer". */
export function queriesFromSkills(skills = {}, max = 6) {
  const nice = { 'node.js': 'node.js', '.net': '.net', 'c#': 'c#', 'c++': 'c++' };
  return Object.entries(skills)
    .filter(([s]) => ['lang', 'framework', 'mobile', 'data'].includes(SKILLS[s]?.kind) && !['html', 'css', 'sass', 'sql', 'bash', 'c', 'r', 'go', 'bootstrap', 'jquery', 'etl', 'ocr', 'llm', 'rag'].includes(s))
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([s]) => (SKILLS[s].kind === 'data' ? `${nice[s] || s} engineer` : `${nice[s] || s} developer`));
}
