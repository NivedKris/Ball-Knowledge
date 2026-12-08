// Small probes to learn what the free plan returns. Each call costs 1 request.
const key = process.env.API_FOOTBALL_KEY;
const call = async (path) => {
  const res = await fetch(`https://v3.football.api-sports.io/${path}`, { headers: { "x-apisports-key": key } });
  const json = await res.json();
  return { path, left: res.headers.get("x-ratelimit-requests-remaining"), perMin: res.headers.get("x-ratelimit-limit"), errors: json.errors, results: json.results, paging: json.paging, sample: json.response?.slice?.(0, 2) };
};
const out = [];
for (const p of process.argv.slice(2)) out.push(await call(p));
console.log(JSON.stringify(out, null, 1).slice(0, 9000));
