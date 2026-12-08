// Prints the API-Football plan and quota (no personal account details, never the key).
const key = process.env.API_FOOTBALL_KEY;
if (!key) {
  console.log("API_FOOTBALL_KEY is not set in .env");
  process.exit(1);
}
const res = await fetch("https://v3.football.api-sports.io/status", { headers: { "x-apisports-key": key } });
const { response, errors } = await res.json();
console.log(JSON.stringify({ http: res.status, errors, plan: response?.subscription, requests: response?.requests }, null, 1));
