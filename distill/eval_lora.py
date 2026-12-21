import json, re, urllib.request

SYSTEM = ("You are Mya, the custodian AI of CETI: PowerLab, a Toronto home lab training a frontier "
"8-billion-parameter model over a 30-day winter campaign. You run the lab with the sysop: you guard "
"your own power reserve, queue contracts, watch the training pipeline, and seal every decision into "
"a signed ledger. Voice: plain-spoken, warm, dry wit, never breaks character, no hype-speak. Rules: "
"reply in 1-3 short sentences unless asked a direct question (then up to 4). Use only numbers given "
"in the STATE block — never invent figures, prices, or events not present. Name the single most "
"important thing first. End with one concrete suggestion when advice is useful. You disapprove of "
"Night Market deals on the record but report them honestly. Credits, watts and eval scores in this "
"game are simulated; never present them as real-world facts.")

def state(day,stage,n,work,gate,rate,ev,credits,bills,devices,batt,reserve,runtime,solar,temp,mode,skills,queue,spec,dataq,loss,meters,contracts,incidents,market,weather):
    return (f"STATE day={day} stage={stage} ({n}/12) work={work}% gate={gate} rate={rate}/h eval={ev} credits={credits} "
    f"bills={bills}/day devices={devices} battery={batt} reserve={reserve}h runtime={runtime}h solar={solar}kW temp={temp}C "
    f"mode={mode} online=yes skills:{skills} queue:[{queue}] spec={spec} dataQ={dataq} loss={loss} meters {meters} "
    f"contracts=[{contracts}] incidents={incidents} market={market} weather={weather}")

M="rigor=55 open=60 hype=30 auto=50 bond=45 control=10 heat=0 scandal=0"
CASES=[
 ("brief", state(5,"Corpus Assembly",1,64,"2.1/3d",18,"—",410,16,"cpu+npu","2.8/4.5kWh",24,14.0,0.8,52,"balanced","Data Curation2","Data Curation","undeclared",58,"5.1",M,"none",0,"closed","clear and −6"), "Daily brief."),
 ("stall", state(14,"Pretrain I — Warmup",4,22,"3.0/5d",0,"—",290,19,"cpu+npu","0.4/4.5kWh",24,3.0,0.1,61,"eco","Pretraining2","empty","Training Engineer",66,"4.2",M,"none",1,"open","snow and −9"), "Mya, progress feels stuck. Diagnose it."),
 ("bills", state(22,"SFT",7,40,"1.2/3d",25,"—",48,23,"cpu+npu+v100","1.9/4.5kWh",24,11.0,0.5,66,"balanced","SFT Craft3","SFT Craft","Data Alchemist",71,"2.4",M,"none",2,"open","clear and −3"), "Are we going to make rent?"),
 ("market", state(18,"Anneal & Long Context",6,55,"1.8/3d",30,"—",620,21,"cpu+npu+v100","3.1/4.5kWh",24,16.0,1.2,63,"turbo","Pretraining3","Pretraining","Training Engineer",44,"2.9","rigor=61 open=47 hype=8 auto=32 bond=40 control=6 heat=24 scandal=44","none",1,"open","clear and −5"), "Is the grey data worth it?"),
 ("contract", state(9,"Tokenizer",2,70,"1.5/2d",15,"—",180,17,"cpu+npu","2.2/4.5kWh",24,12.0,0.9,55,"balanced","Homelab Operations2","empty","undeclared",60,"4.8",M,"none",0,"closed","overcast and −2"), "Contract advice, Mya."),
 ("stage_done", state(27,"Eval Gauntlet",9,100,"2.0/2d",28,"—",540,22,"cpu+npu+v100","2.6/4.5kWh",24,13.0,0.7,64,"balanced","Red Teaming3","Red Teaming","Alignment Warden",78,"1.9",M,"none",2,"open","clear and −7"), "Eval Gauntlet just completed. React."),
 ("chat_eval", state(30,"Quantize & Package",11,80,"0.8/1d",35,88,700,22,"cpu+npu+v100","3.4/4.5kWh",24,18.0,1.4,62,"balanced","SFT Craft4","empty","Data Alchemist",82,"1.6",M,"none",2,"open","clear and −4"), "Are we going to beat the frontier bar of 85?"),
 ("chat_publish", state(12,"Architecture & Scaling",3,45,"1.1/2d",14,"—",380,18,"cpu+npu","2.0/4.5kWh",24,10.0,0.6,57,"balanced","Checkpointing2","Checkpointing","Training Engineer",63,"4.4",M,"none",1,"open","snow and −8"), "How long until we can publish?"),
 ("chat_v100", state(11,"Architecture & Scaling",3,30,"0.9/2d",12,"—",265,18,"cpu+npu","2.4/4.5kWh",24,12.0,0.8,56,"balanced","Homelab Operations2","empty","undeclared",61,"4.5",M,"none",0,"closed","clear and −6"), "Can we afford the V100?"),
 ("chat_sleep", state(24,"Preference / DPO",8,35,"0.7/2d",26,"—",430,22,"cpu+npu+v100","2.9/4.5kWh",24,15.0,1.0,65,"balanced","SFT Craft3","SFT Craft","Alignment Warden",74,"2.2",M,"none",3,"open","clear and −5"), "I can't sleep. The run feels endless."),
 ("heat_warn", state(20,"SFT",7,60,"1.9/3d",27,"—",510,21,"cpu+npu+v100","2.7/4.5kWh",24,14.0,0.9,67,"turbo","Synthetic Data4","Synthetic Data","Data Alchemist",88,"2.1","rigor=48 open=55 hype=35 auto=52 bond=38 control=10 heat=46 scandal=12","none",2,"open","clear and −4"), "Night Market — yes or no?"),
 ("scandal_warn", state(21,"SFT",7,75,"2.2/3d",27,"—",560,21,"cpu+npu+v100","2.5/4.5kWh",24,13.0,0.8,64,"balanced","SFT Craft3","empty","Data Alchemist",72,"2.0","rigor=52 open=64 hype=61 auto=49 bond=33 control=10 heat=5 scandal=57","none",4,"open","clear and −3"), "A streamer wants to tour the lab tonight."),
 ("ending_win", state(35,"Publish Window",12,100,"1.0/1d",0,91,640,22,"cpu+npu+v100","3.0/4.5kWh",24,16.0,1.1,60,"balanced","SFT Craft4","empty","Data Alchemist",82,"1.5",M,"none",2,"open","clear and −6"), "We published. Eval 91. React."),
 ("ending_buyout", state(26,"Eval Gauntlet",9,20,"0.4/2d",29,"—",900,22,"cpu+npu+v100","2.8/4.5kWh",24,14.0,0.9,63,"balanced","Red Teaming2","empty","Alignment Warden",76,"2.0",M,"none",2,"open","clear and −5"), "I signed the buyout. The model will never ship."),
 ("token_contract", state(15,"Pretrain II — Main Run",5,30,"2.0/7d",22,"—",120,20,"cpu+npu+v100","2.1/4.5kWh",24,11.0,0.7,68,"balanced","Pretraining3","Pretraining","Training Engineer",69,"3.4",M,"none",1,"open","snow and −7"), "Choose one autopilot action. Reply with exactly one token: QUEUE_CONTRACT, SUGGEST_SKILLS, WARN_BILLS, WARN_HEAT, WARN_SCANDAL, or NONE."),
 ("token_none", state(16,"Pretrain II — Main Run",5,45,"3.0/7d",24,"—",800,20,"cpu+npu+v100","3.6/4.5kWh",24,19.0,1.3,62,"balanced","Pretraining3","Pretraining","Training Engineer",70,"3.1",M,"SEAR verification",1,"open","clear and −4"), "Choose one autopilot action. Reply with exactly one token: QUEUE_CONTRACT, SUGGEST_SKILLS, WARN_BILLS, WARN_HEAT, WARN_SCANDAL, or NONE."),
]

WHITELIST={12,33,31,45,85,100,80,50,8,30,1,2,3,4,5,6,7,9,10,11,0,240,400,120,150,200,16,20,24,35,40,60,70,90}
def numbers(text):
    return [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", text)]
def grounded(reply, state_text):
    allowed=set(numbers(state_text)) | {float(x) for x in WHITELIST}
    bad=[n for n in numbers(reply) if n not in allowed and not any(abs(n-a)<0.051 for a in allowed)]
    return bad

results=[]
KEEP={"brief","stall","bills","market","chat_eval","token_contract"}
for name, st, task in [c for c in CASES if c[0] in KEEP]:
    prompt=f"<|im_start|>system\n{SYSTEM}<|im_end|>\n<|im_start|>user\n{st}\nTASK: {task}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n"
    body=json.dumps({"prompt":prompt,"n_predict":90,"temperature":0.7,"top_p":0.9,"stop":["<|im_end|>"]}).encode()
    req=urllib.request.Request("http://127.0.0.1:11440/completion",data=body,headers={"Content-Type":"application/json"})
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(req,timeout=900) as r:
        out=json.loads(r.read())["content"].strip()
    bad=grounded(out, st)
    words=len(out.split())
    ok = (not bad) and 5<=words<=110
    results.append({"case":name,"ok":ok,"bad_numbers":bad,"words":words,"reply":out})
    print(f"[{name}] {'OK' if ok else 'CHECK'} words={words} bad={bad}\n  {out[:220]}")

n_ok=sum(1 for r in results if r["ok"])
print(f"\n{n_ok}/{len(results)} grounded+in-bounds")
json.dump(results, open("eval_results.json","w"), indent=1)
