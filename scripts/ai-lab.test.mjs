import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync } from 'node:fs';
import { examples } from '../src/data/ai-examples.js';
import { trades } from '../src/data/trades.js';
import { advise } from '../src/advisor.js';
import { duration, formats, meetingBrief, pilotPlan, preview, promptText, selection, tasks, timeEstimate } from '../src/ai-flows.js';

test('Each industry has a deep link, a photo and two branches per task', () => {
  assert.deepEqual(Object.keys(examples).sort(),trades.map(t=>t.label).sort());
  for (const [industry, item] of Object.entries(examples)) {
    for (const size of ['', '-640']) assert.ok(existsSync('public/images/insikter/' + item.photo + size + '.webp'));
    for (const task of Object.keys(tasks)) {
      const params = new URLSearchParams({bransch:item.id, uppgift:task});
      assert.deepEqual(selection(params), {industry,task});
      const initial = preview(industry,task,false);
      const changed = preview(industry,task,true);
      assert.notEqual(initial.result,changed.result);
      assert.notEqual(promptText(industry,task,false),promptText(industry,task,true));
      for (const format of Object.keys(formats(task))) {
        const prompt = promptText(industry,task,false,{format,rule:'En egen instruktion'});
        assert.ok(prompt.includes(initial.input));
        assert.ok(prompt.includes(formats(task)[format]));
        assert.ok(prompt.includes('En egen instruktion'));
        assert.doesNotMatch(prompt,/undefined|NaN/);
      }
    }
    assert.match(preview(industry,'offert',true).status,/stoppas/);
    assert.match(preview(industry,'inlagg',false).status,/klartecken/);
    assert.equal(preview(industry,'inlagg',true).result,item.post);
    assert.doesNotMatch(preview(industry,'svar',true).result,/undefined/);
  }
});

test('The estimate includes review time and preserves negative and zero outcomes', () => {
  assert.deepEqual(timeEstimate(60,12,5),{today:720,future:300,delta:420,annual:5040});
  assert.equal(timeEstimate(1,1,2).annual,-12);
  assert.equal(timeEstimate(0,20,5).delta,0);
  assert.equal(timeEstimate(60,5,5).annual,0);
  assert.equal(duration(90),'1 timme 30 min');
  assert.equal(duration(0),'0 min');
});

test('The meeting brief only accepts known choices and bounded integers', () => {
  const params = new URLSearchParams({bransch:'flytt',uppgift:'offert',antal:30,fore:18,efter:3,rule:'privat'});
  const brief = meetingBrief(params);
  assert.match(brief,/7 timmar 30 min/);
  assert.doesNotMatch(brief,/privat/);
  for (const [key,value] of [['bransch','okänd'],['uppgift','__proto__'],['antal',501],['fore',0],['efter',121],['fore','2.1']]) {
    const invalid = new URLSearchParams(params);
    invalid.set(key,value);
    assert.equal(meetingBrief(invalid),'');
  }
  params.set('efter',20);
  assert.match(meetingBrief(params),/ingen tidsvinst/);
  const plan = pilotPlan('Flytt','offert',[30,18,3],'privat');
  assert.match(plan,/privat/);
  assert.match(plan,/7 timmar 30 min/);
  assert.equal(plan.match(/^\d\d +\|/gm).length,10);
});

test('The advisor keeps the trade and task for follow-ups and distinguishes AI search', () => {
  const agent = advise('Vad kan en AI-agent göra för en elfirma?');
  assert.match(agent.link[1],/bransch=el#/);
  const offer = advise('Hur följer vi upp en offert?',agent.context);
  assert.match(offer.link[1],/uppgift=offert&bransch=el/);
  const minutes = advise('Hur mycket tid kan vi spara?',offer.context);
  assert.match(minutes.link[1],/uppgift=offert&bransch=el#tidskalkyl/);
  assert.match(advise('Vad kostar det?', minutes.context).intro,/offert/);
  assert.match(advise('Kan ChatGPT skriva kundsvar?').link[1],/ai-automation/);
  assert.match(advise('Hur syns vi i ChatGPT?',agent.context).link[1],/hur-syns-man-i-chatgpt/);
  assert.match(advise('Kan AI göra ett inlägg för en arborist?').link[1],/uppgift=inlagg&bransch=arborist/);
});
