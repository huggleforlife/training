const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {join,resolve,dirname,basename} = require('node:path');
const {spawn} = require('node:child_process');

const root = resolve(__dirname,'..');
const url = 'http://127.0.0.1:4173/training/';
const screenshots = process.env.TRAINING_SCREENSHOTS === '1' ? join(root,'docs','qa-4.1') : null;
const chrome = process.env.TRAINING_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const delay = ms => new Promise(r=>setTimeout(r,ms));
async function until(check) {
  for (let i=0;i<100;i++) {
    try { const result=await check(); if (result) return result; } catch {}
    await delay(100);
  }
  throw Error('Timed out');
}

async function run() {
  assert.equal((await fetch(url)).status,200,'Run node tests/serve.cjs first');
  if (screenshots) await fs.mkdir(screenshots,{recursive:true});
  const work = await fs.mkdtemp(join(__dirname,'.browser-'));
  assert.equal(dirname(work),__dirname);
  assert.match(basename(work),/^\.browser-/);
  const browser = spawn(chrome,[
    '--headless=new','--disable-gpu',...(process.env.TRAINING_SOFTWARE === '1' ? ['--in-process-gpu','--use-angle=swiftshader','--disable-gpu-compositing'] : []),'--remote-debugging-port=0','--remote-debugging-address=127.0.0.1',
    '--no-first-run','--no-default-browser-check','--disable-background-networking',
    '--disable-component-update','--disable-sync','--no-proxy-server',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost','--user-data-dir='+work,'about:blank',
  ],{cwd:root,windowsHide:true,stdio:['ignore','ignore','pipe']});
  const closed = new Promise(r=>browser.on('close',r));
  let socket, error;
  let stderr='';
  browser.stderr.on('data',data=>{stderr=(stderr+data).slice(-3500);});
  browser.on('error',e=> { error=e; });
  try {
    const port = await until(async () => (await fs.readFile(join(work,'DevToolsActivePort'),'utf8')).split('\n')[0].trim())
      .catch(e=>{throw error || e;});
    const [page] = await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
    socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((ok,bad) => {
      const timeout=setTimeout(()=>bad(Error('DevTools WebSocket connection timed out')),5000);
      socket.onopen=()=>{clearTimeout(timeout);ok();};
      socket.onerror=event=>{clearTimeout(timeout);bad(Error(event.message || 'DevTools WebSocket failed'));};
    });
    let sequence=0;
    const pending = new Map(), pageErrors=[], requestFailures=[], loaded=[], consoleErrors=[];
    function send(method,params = {}) {
      const id=++sequence;
      return new Promise((ok,bad)=>{
        const timeout=setTimeout(()=>{pending.delete(id);bad(Error(method+' timed out'));},15000);
        pending.set(id,{ok:r=>{clearTimeout(timeout);ok(r);},bad:e=>{clearTimeout(timeout);bad(e);}});
        socket.send(JSON.stringify({id,method,params}));
      });
    }
    socket.onclose = event => {
      for (const task of pending.values()) task.bad(Error('DevTools disconnected: '+event.reason));
      pending.clear();
    };
    socket.onmessage = ({data}) => {
      const reply=JSON.parse(data);
      const task=pending.get(reply.id);
      if (task) {
        pending.delete(reply.id);
        if (reply.error) task.bad(Error(reply.error.message));
        else task.ok(reply.result);
      }
      if (reply.method==='Runtime.exceptionThrown') pageErrors.push(reply.params.exceptionDetails);
      if (reply.method==='Runtime.consoleAPICalled' && reply.params.type==='error') consoleErrors.push(reply.params.args);
      if (reply.method==='Network.loadingFailed') requestFailures.push(reply.params.errorText);
      if (reply.method==='Network.responseReceived') loaded.push(reply.params.response);
      if (reply.method==='Page.javascriptDialogOpening') void send('Page.handleJavaScriptDialog',{accept:true});
    };
    async function js(expression) {
      const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
      if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    }
    async function click(key,value) {
      const selector=JSON.stringify('[data-act="'+key+'"]'+(value==null?'':'[data-value="'+value+'"]'));
      return js(`(() => { const el=document.querySelector(${selector}); if (!el || el.disabled) throw Error(${selector}); el.click(); })()`);
    }
    async function set(selector,value) {
      return js(`(() => { const el=document.querySelector(${JSON.stringify(selector)}); el.value=${JSON.stringify(value)};
        for (const type of ['input','change']) el.dispatchEvent(new Event(type,{bubbles:true})); })()`);
    }
    async function shot(name) {
      assert.equal(await js('innerWidth'),390);
      assert.equal(await js('innerHeight'),844);
      assert.ok(await js('document.documentElement.scrollWidth <= innerWidth'),'Layout fits mobile viewport');
      await js('scrollTo(0,0)');
      if (!screenshots) return;
      const {data}=await send('Page.captureScreenshot',{format:'png'});
      await fs.writeFile(join(screenshots,name+'.png'),Buffer.from(data,'base64'));
    }
    const stored = () => js('JSON.parse(localStorage.getItem(Training.key))');
    const active = async () => {
      const x=await stored();
      return x.v2?.active || x.v4.active;
    };
    await Promise.all([send('Page.enable'),send('Runtime.enable'),send('Network.enable')]);
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await send('Page.navigate',{url});
    await until(()=>js('!!(window.Training && navigator.serviceWorker.controller && document.querySelector("h1"))'));
    assert.match(await js('document.title'),/5\.0 · Adaptive Coach/);
    await shot('home');
    await send('Emulation.setDeviceMetricsOverride',{width:320,height:740,deviceScaleFactor:1,mobile:true});
    await js('document.querySelector(".check-in").open=true');
    await set('[name="time-choice"]','10');
    await set('[name="location"]','hotel');
    await js('document.querySelector("form[data-form=context]").requestSubmit()');
    assert.equal((await stored()).v4.context.value.minutes,10);
    assert.ok(await js('document.body.textContent.includes("Сегодня: только собственный вес")'));
    await js('document.querySelector(".check-in").open=true');
    assert.ok(await js('document.documentElement.scrollWidth <= innerWidth'));
    await click('clear-context');
    assert.equal((await stored()).v4.context,undefined);
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await click('tab','profile');
    assert.equal(await js('document.querySelector("[name=gripperKg]").value'),'45');
    assert.equal(await js('document.querySelector("[name=gear-band]").checked'),false);
    await shot('profile');
    await click('recommend','all');
    assert.equal(await js('document.querySelector("[name=gear-dumbbell]").checked'),false);
    assert.equal((await stored()).v4.profile.gear.dumbbell,false);
    await set('[name=intensity]','hard');
    assert.ok(await js('document.querySelector("#settings-preview").textContent.includes("Добавится")'));
    await set('[name=intensity]','medium');
    await js('document.querySelector("[name=gear-dumbbell]").click(); document.querySelector("form[data-form=profile]").requestSubmit()');
    assert.equal((await stored()).v4.profile.gear.dumbbell,true);
    await click('tab','library');
    await shot('library');
    await set('#query','отжимания с колен');
    assert.equal(await js('document.querySelectorAll("[data-entry]").length'),1);
    await js('document.querySelector("[data-entry] summary").click()');
    await until(()=>js('!!document.querySelector("[data-entry] canvas")'));
    const poseFrame = () => js('document.querySelector("[data-entry] .pose-fallback")?.outerHTML || document.querySelector("[data-entry] canvas").toDataURL()');
    const initial=await poseFrame();
    await click('frame','1');
    assert.notEqual(await poseFrame(),initial);
    await click('tab','progress');
    await shot('progress');
    await set('[name=kg]',66.2);
    await js('document.querySelector("form[data-form=weight]").requestSubmit()');
    assert.equal((await stored()).weight[0].kg,66.2);
    await click('tab','home');
    await click('begin');
    for (let i=0;i<3;i++) await click('skip');
    assert.equal((await active()).steps[(await active()).cursor].group,'Основная часть');
    await shot('exercise');
    await click('work');
    const first=await active(), item=first.steps[first.cursor];
    await click('target');
    assert.equal((await active()).logs.at(-1).rep,item.target);
    assert.ok(await js('document.querySelector(".rest-screen .instructions")'));
    assert.equal((await active()).phase,'rest');
    await click('extend','15');
    await click('extend','30');
    assert.ok((await active()).deadline-Date.now()>100000);
    await shot('rest');
    await click('tab','profile');
    await set('[name=program]','boxing');
    assert.equal((await stored()).v4.profile.program,'hybrid');
    await js('document.querySelector("form[data-form=profile]").requestSubmit()');
    assert.equal((await stored()).v4.profile.program,'boxing');
    assert.deepEqual((await active()).steps,first.steps);
    await send('Page.reload');
    await until(()=>js('!!document.querySelector("[data-act=resume]")'));
    await click('resume');
    await js('window.realNow=Date.now;Date.now=()=>realNow()+20*60000');
    await until(()=>js('!!document.querySelector("[data-act=work]")'));
    assert.equal((await active()).phase,'prep','Rest expiry opens prep without starting work');
    await js('Date.now=realNow');
    assert.equal((await active()).cursor,first.cursor+1);
    await click('alternatives');
    assert.ok(await js('!!document.querySelector("[data-act=replace]")'));
    await click('alternatives');
    await click('work');
    await click('alternatives');
    await click('replace','knee-push');
    assert.equal((await active()).phase,'prep');
    assert.equal((await active()).steps[(await active()).cursor].id,'knee-push');
    await click('work');
    await js('document.querySelector("[data-actual]").open=true');
    await set('#actual','0');
    await set('#reason','Тяжело');
    await click('mark');
    assert.equal((await active()).logs.at(-1).rep,0);
    await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    await send('Page.reload');
    await until(()=>js('!!document.querySelector("[data-act=resume]")'));
    assert.equal(await js('navigator.onLine'),false);
    await click('resume');
    assert.equal((await active()).id,first.id);
    await click('abort');
    assert.equal((await stored()).v4.records[0].finished,false);
    await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
    assert.equal(pageErrors.length,0,JSON.stringify(pageErrors));
    assert.equal(consoleErrors.length,0,JSON.stringify(consoleErrors));
    const failedAssets = loaded.filter(x=>x.status>=400).map(x=>x.url);
    assert.ok(failedAssets.every(x => /\/(?:icon-\d+\.png|favicon\.ico)$/.test(x)),failedAssets.join(', '));
    console.log('Chromium 390×844: profile, library frames, weight, resume, offline, timers and mobile layout passed');
    console.log('Optional HTTP misses:',[...new Set(failedAssets)].join(', ') || 'none observed');
    console.log('Network cancellations:',[...new Set(requestFailures)].join(', ') || 'none observed');
  } catch (err) {
    if (stderr) console.error(stderr);
    throw err;
  } finally {
    socket?.close();
    browser.kill();
    await closed;
    await fs.rm(work,{recursive:true,force:true,maxRetries:7,retryDelay:200});
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
