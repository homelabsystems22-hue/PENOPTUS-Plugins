// PANOPTES plugin: upcoming rocket launches, one marker per launch pad.
// Data: Launch Library 2 by The Space Devs (free, no key, 15 requests an hour).
const URL = "https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=40&mode=normal";
const HOUR = 3600_000;

const when = (iso) => `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;

function countdown(ms) {
  const hours = (ms - Date.now()) / HOUR;
  if (hours < 0) return "now or just gone";
  if (hours < 48) return `in ${Math.max(1, Math.round(hours))} h`;
  return `in ${Math.round(hours / 24)} days`;
}

export default {
  name: "Rocket launches",
  emoji: "🚀",
  color: "#7bed9f",
  every: 30, // minutes; keeps well inside the free limit

  async run({ fetchJson }) {
    const data = await fetchJson(URL, { timeoutMs: 30_000 });
    if (!Array.isArray(data.results)) throw new Error("Launch Library sent an unexpected reply");

    // "Upcoming" still lists launches from the past day or so; leave the old ones out.
    const launches = data.results
      .filter((l) => l.net && Date.parse(l.net) > Date.now() - 3 * HOUR && l.pad?.latitude != null && l.pad?.longitude != null)
      .sort((a, b) => Date.parse(a.net) - Date.parse(b.net));

    const pads = new Map();
    for (const l of launches) {
      if (!pads.has(l.pad.id)) pads.set(l.pad.id, []);
      pads.get(l.pad.id).push(l);
    }

    return [...pads.values()].map(([next, ...later]) => {
      const provider = next.launch_service_provider?.name ?? "unknown provider";
      const site = next.pad.location?.name ?? next.pad.name;
      const extra = {
        "Lift-off": `${when(next.net)} (${countdown(Date.parse(next.net))})`,
        Provider: provider,
        Rocket: next.rocket?.configuration?.full_name ?? next.rocket?.configuration?.name ?? "not stated",
        "Mission type": next.mission?.type ?? "not stated",
        Orbit: next.mission?.orbit?.name ?? "not stated",
        Status: next.status?.name ?? "not stated",
        Pad: next.pad.name,
      };
      if (later.length) extra["Also from this pad"] = later.slice(0, 3).map((l) => `${l.name} (${l.net.slice(0, 10)})`).join("; ");
      return {
        id: `pad-${next.pad.id}`,
        title: `🚀 ${next.name}`,
        description: `${countdown(Date.parse(next.net))}: ${provider} from ${site}. ${when(next.net)}. Dates often move.`,
        lat: Number(next.pad.latitude),
        lon: Number(next.pad.longitude),
        time: next.net,
        extra,
      };
    });
  },
};