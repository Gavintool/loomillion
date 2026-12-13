export const bugAreas=['Daily','Unlimited','Replay','Sign-in or account','Leaderboard','Display or sound','Other'];

export function bugReport({area,description,steps=''}) {
  if (!bugAreas.includes(area)) return {error:'Choose where the issue happened.'};
  if (typeof description!=='string' || description.trim().length<5 || description.length>800)
    return {error:'Describe what went wrong in 5–800 characters.'};
  if (typeof steps!=='string' || steps.length>300) return {error:'Use up to 300 characters for the steps.'};
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e\u2066-\u2069]/u.test(description+steps))
    return {error:'Please remove special control characters.'};
  return {area,description:description.trim(),steps:steps.trim()};
}
