const STATUS_TYPES=new Set(["online","idle","dnd","invisible"]);
const FIXED_ACTIVITY={enabled:true,status:"dnd",type:"Watching",text:"W morg hosting"};

export function normalizeBotPresence(){
  return {...FIXED_ACTIVITY};
}

export function buildDiscordPresence(){
  return {
    status:FIXED_ACTIVITY.status,
    activities:[{name:FIXED_ACTIVITY.text,type:3}]
  };
}
