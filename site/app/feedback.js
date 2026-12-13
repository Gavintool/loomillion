import {bugAreas,bugReport} from '../lib/bugs.js';
import {tiers,scores} from '../lib/scoring.js';

export function escapeText(value) {
  return String(value).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
}

export function feedback({modal,api,dialog}) {
  const find=selector=>dialog.querySelector(selector);
  let busy=false;
  const note='<p class="fine">Please leave out private information. Luna can add missing answers automatically. The game owner reviews new questions and uncertain answers.</p>';
  const topics=['life','campus','activity','class','trivia'];

  function invite(questions) {
    modal('Can you help?',`
      <div class="beta-intro"><img src="/pelican.png" alt=""><strong>We’re in beta!</strong></div>
      <p>Our answer lists are still growing. If we missed a Loomis answer you know, would you be willing to share it? Even one helps.</p>
      <button class="big gold" id="send-answer">Suggest an answer</button>
      <button class="big" id="check-answers">Check all five answers</button>
      <button class="switch-account set-link" data-action="close">Maybe later</button>`);
    find('#send-answer').onclick=()=>form(questions);
    find('#check-answers').onclick=()=>{
      dialog.close();
      for (const details of document.querySelectorAll('.review details')) details.open=true;
      document.querySelector('.breakdown').scrollIntoView({block:'start'});
    };
  }

  function homeForm() {
    form([],null,true);
  }

  function form(list,id=null,custom=false) {
    const selected=list.find(q=>q.id===id);
    modal(custom?'Suggest a new question':'Suggest an answer',`
      <p>${custom?'What would be fun to ask other Pelicans? Include at least three possible answers.':'Know an answer we missed? Thank you for helping us fill in the gaps.'}</p>
      <form class="contribution">
        ${custom ? `
          <label>New question<input name="question" required minlength="5" maxlength="150" placeholder="Name a…"></label>
          <label>Answers <small>3–20, one per line</small><textarea name="answers" rows="4" maxlength="1800" required></textarea></label>`
        : `<label>Question<select name="target" required></select></label>
          <p class="chosen"></p>
          <label>Missing answer<input name="answer" required maxlength="90" autocomplete="off" placeholder="One answer or nickname"></label>`}
        ${note}
        <p class="feedback-error" role="alert"></p>
        <button type="submit" class="big gold">Send suggestion</button>
      </form>
      ${list.length ? `<button class="switch-account set-link" id="change-form">${custom?'Suggest a missing answer':'Suggest a new question instead'}</button>` : ''}`);
    const entry=find('.contribution');
    const fields=entry.elements;
    if (!custom) {
      const select=fields.target;
      const describe=()=>{
        const question=list.find(q=>q.id===select.value)?.question || '';
        find('.chosen').textContent=question.length>31 ? question : '';
      };
      select.add(new Option('Choose a question',''));
      for (const q of list) select.add(new Option(q.question,q.id));
      if (selected) select.value=selected.id;
      select.onchange=describe;
      describe();
    }
    if (list.length) find('#change-form').onclick=()=>form(list,id,!custom);
    entry.onsubmit=async event=>{
      event.preventDefault();
      if (busy) return;
      const target=custom?null:fields.target.value;
      const labels=custom?fields.answers.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean):[fields.answer.value.trim()];
      const button=entry.querySelector('button');
      busy=button.disabled=true;
      const error=find('.feedback-error');
      try {
        await api({type:'suggest',questionId:target,question:fields.question?.value,answers:labels.map(label=>({label}))});
        if (!entry.isConnected || !dialog.open) return;
        modal('Thanks, Pelican!',`<div class="welcome-player"><img src="/pelican.png" alt="">Thanks for helping us improve Loomillion. Suggestions go through review before they’re added.</div>
          <button class="big gold" data-action="close">Done</button>
          <button class="switch-account set-link" id="another">Send another suggestion</button>`);
        find('#another').onclick=()=>form(list,target,custom);
      } catch(e) {error.textContent=e.message;}
      finally {busy=button.disabled=false;}
    };
  }

  async function inbox() {
    modal('Suggestions','<p id="loading-review">Loading suggestions…</p>');
    const loading=find('#loading-review');
    let data;
    try {data=await api(null,'inbox');} catch(e) {loading.textContent=e.message;return;}
    if (!loading.isConnected || !dialog.open) return;
    const {items,total,removed}=data;
    modal('Suggestions',`
      <p class="fine">${total} awaiting your review · ${removed} removed by Luna</p>
      ${items.length ? '<p class="fine">Tap a suggestion to edit it and assign points. Only you can publish.</p>' : '<p>You’re all caught up.</p>'}
      <div class="queue">${items.map((row,i)=>`<button data-review="${i}"><small>${row.source?'Terra · ':''}${row.questionId?'Answer':row.duplicate?'Duplicate question':'New question'} · ${row.state==='pending'?'Awaiting Luna':row.duplicate && row.state==='duplicate'?'Luna confirmed':'Ready for review'}</small>
        <strong>${escapeText(row.question)}</strong><span>${escapeText(row.answers.map(a=>a.label).join(' · '))}</span></button>`).join('')}</div>
      ${total>items.length?'<p class="fine">Showing the oldest 40. More will appear as you review.</p>':''}
      <button class="big" data-action="account">My account</button>`);
    for (const button of dialog.querySelectorAll('[data-review]')) button.onclick=()=>edit(items[Number(button.dataset.review)]);
  }

  function edit(row) {
    const match=row.duplicate;
    const merge=!!match?.id;
    const custom=!row.questionId && !merge;
    const answers=merge?row.missing:row.answers;
    modal('Review suggestion',`
      ${row.source?`<p class="fine">Found by Terra · <a href="${escapeText(row.source)}" target="_blank" rel="noopener noreferrer">Check Loomis source ↗</a></p>`:''}
      <form class="contribution">
        ${match ? `<p class="fine">${match.queued?'An earlier suggestion asks the same question':'Already in the game'} · ${escapeText(match.question)}</p>` : ''}
        ${custom ? `<label>Question<textarea name="question" rows="2" maxlength="150" required>${escapeText(row.question)}</textarea></label>
          <label>Topic<select name="slot">${topics.map(s=>`<option ${s===row.slot?'selected':''}>${s}</option>`).join('')}</select></label>`
          : `<p><b>${escapeText(row.question)}</b></p>`}
        <p>${merge ? answers.length?'Only missing answers are shown.':'All suggested answers are already accepted.' : 'Answer and rarity'}</p>
        ${answers.map(a=>`<div class="review-choice"><input aria-label="Answer" value="${escapeText(a.label)}" maxlength="90" ${custom||merge||row.source?'':'required'}>
          <select aria-label="Rarity">${tiers.slice(1).map((name,i)=>`<option value="${scores[i+1]}" ${scores[i+1]===a.points?'selected':''}>${scores[i+1]} · ${name}</option>`).join('')}</select></div>`).join('')}
        ${custom ? '<p class="fine">Clear an answer to omit it. Keep at least three.</p>' : ''}
        <p class="feedback-error" role="alert"></p>
        ${answers.length ? `<button class="big gold" type="submit">${merge?'Add missing answers':'Approve & publish'}</button>` : ''}
        <button class="big" type="button" id="decline">Decline</button>
      </form><button class="switch-account set-link" id="return-queue">Back to suggestions</button>`);
    const entry=find('form');
    const error=find('.feedback-error');
    const decide=async type=>{
      if (busy) return;
      busy=true;
      const answers=[...entry.querySelectorAll('.review-choice')].map(div=>({
        label:div.querySelector('input').value.trim(),points:Number(div.querySelector('select').value)
      })).filter(a=>a.label);
      try {
        await api({type,id:row.id,answers,mergeId:match?.id,slot:entry.elements.slot?.value,question:entry.elements.question?.value});
        if (dialog.open && entry.isConnected) await inbox();
      } catch(e) {error.textContent=e.message;}
      finally {busy=false;}
    };
    entry.onsubmit=e=>{e.preventDefault();decide('publish');};
    find('#decline').onclick=e=>{
      if (e.target.dataset.confirm) return decide('decline');
      e.target.dataset.confirm='yes';
      e.target.textContent='Confirm decline';
    };
    find('#return-queue').onclick=inbox;
  }
  function reportBug(mode) {
    const area={daily:'Daily',practice:'Unlimited',replay:'Replay'}[mode];
    modal('Report a bug',`
      <form class="contribution" id="bug-form">
        <label>Where did it happen?
          <select name="area" required><option value="">Choose an area</option>
            ${bugAreas.map(a=>`<option ${a===area?'selected':''}>${a}</option>`).join('')}
          </select>
        </label>
        <label>What went wrong?
          <textarea name="description" rows="4" required minlength="5" maxlength="800" placeholder="What did you expect, and what happened instead?"></textarea>
        </label>
        <label>How can we reproduce it? <small>Optional</small>
          <textarea name="steps" rows="2" maxlength="300" placeholder="What did you tap or type just before it happened?"></textarea>
        </label>
        <p class="fine">Only the game owner sees this report. Leave out passwords, names and other personal details.</p>
        <p role="alert" class="feedback-error"></p>
        <button class="big gold" type="submit">Send report</button>
      </form>`);
    const form=find('#bug-form'), button=form.querySelector('button'), message=form.querySelector('[role=alert]');
    form.onsubmit=async event=>{
      event.preventDefault();
      if (button.disabled) return;
      const report=bugReport(Object.fromEntries(new FormData(form)));
      if (report.error) {message.textContent=report.error;return;}
      button.disabled=true;
      button.textContent='Sending…';
      message.textContent='';
      try {
        await api({type:'reportBug',...report});
        if (!dialog.open || !form.isConnected) return;
        modal('Report sent',`<div class="welcome-player"><img src="/pelican.png" alt="">Thanks for helping! The game owner can now review your report.</div>
          <button class="big gold" data-action="close">Done</button>`);
      } catch(e) {
        message.textContent=e.message;
        button.disabled=false;
        button.textContent='Try again';
      }
    };
  }

  async function bugs(resolved=0,page=0) {
    modal('Bug reports','<p id="bug-loading">Loading reports…</p>');
    const loading=find('#bug-loading');
    let data;
    try {data=await api(null,'bugs&resolved='+resolved+'&page='+page);}
    catch(e) {loading.textContent=e.message;return;}
    if (!dialog.open || !loading.isConnected) return;
    const {counts,items}=data;
    if (page && !items.length) return bugs(resolved,page-1);
    const date=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/New_York'});
    modal('Bug reports',`
      <div class="bug-tabs">${['Open','Resolved'].map((label,i)=>`<button class="set-link" data-tab="${i}" aria-pressed="${i===resolved}">${label} (${counts[i]})</button>`).join('')}</div>
      ${items.map((item,i)=>`<article class="bug-item">
        <strong>${escapeText(item.area)}</strong> <small>${date.format(item.created)} ET</small>
        <p>${escapeText(item.description)}</p>
        ${item.steps?`<p class="fine"><b>Steps</b><br>${escapeText(item.steps)}</p>`:''}
        <button class="set-link" data-bug="${i}">${resolved?'Reopen':'Mark resolved'}</button>
        <div role="alert" class="feedback-error"></div>
      </article>`).join('') || `<p>No ${resolved?'resolved':'open'} reports.</p>`}
      <nav class="set-picker">${page?`<button class="set-link" data-page="${page-1}">← Newer</button>`:''}
        ${(page+1)*10<counts[resolved]?`<button class="set-link" data-page="${page+1}">Older →</button>`:''}</nav>
      <button class="big" data-action="account">Back to account</button>`);
    for (const btn of dialog.querySelectorAll('[data-tab]')) btn.onclick=()=>bugs(Number(btn.dataset.tab));
    for (const btn of dialog.querySelectorAll('[data-page]')) btn.onclick=()=>bugs(resolved,Number(btn.dataset.page));
    for (const btn of dialog.querySelectorAll('[data-bug]')) btn.onclick=async()=>{
      btn.disabled=true;
      try {
        await api({type:'updateBug',id:items[Number(btn.dataset.bug)].id,resolved:!resolved});
        if (dialog.open && btn.isConnected) await bugs(resolved,page);
      } catch(e) {btn.nextElementSibling.textContent=e.message;btn.disabled=false;}
    };
  }

  return {invite,homeForm,form,inbox,reportBug,bugs};
}
