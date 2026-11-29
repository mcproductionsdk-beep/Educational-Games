const copy={
  en:['Response','Correct answer','Model answer','Correct','Incorrect'],
  es:['Respuesta','Respuesta correcta','Respuesta modelo','Correcta','Incorrecta'],
  de:['Antwort','Richtige Antwort','Musterantwort','Richtig','Falsch'],
  da:['Svar','Korrekt svar','Eksempelsvar','Rigtigt','Forkert'],
  sv:['Svar','Rätt svar','Exempelsvar','Rätt','Fel'],
  nb:['Svar','Riktig svar','Eksempelsvar','Riktig','Feil'],
  fr:['Réponse','Bonne réponse','Exemple de réponse','Correct','Incorrect'],
  it:['Risposta','Risposta corretta','Risposta modello','Corretta','Errata']
};
const feedbackCopy={
 en:['Words identified','Missed','Extra selections','Practice response · unscored','Automatically scored','Written responses'],
 es:['Palabras identificadas','Faltan','Selecciones adicionales','Práctica sin calificar','Corrección automática','Respuestas escritas'],
 de:['Erkannte Wörter','Fehlende Wörter','Zusätzliche Auswahl','Übungsantwort ohne Punkte','Automatisch bewertet','Schriftliche Antworten'],
 da:['Genkendte ord','Manglende ord','Ekstra valg','Øvelsessvar uden point','Automatisk bedømt','Skriftlige svar'],
 sv:['Identifierade ord','Saknade ord','Extra val','Övningssvar utan poäng','Automatiskt rättat','Skriftliga svar'],
 nb:['Gjenkjente ord','Manglende ord','Ekstra valg','Øvingssvar uten poeng','Automatisk vurdert','Skriftlige svar'],
 fr:['Mots reconnus','Mots manquants','Choix supplémentaires','Entraînement sans note','Correction automatique','Réponses écrites'],
 it:['Parole riconosciute','Parole mancanti','Scelte aggiuntive','Esercizio senza voto','Correzione automatica','Risposte scritte']
};
export function appendReview(parent,groups,lang){
  const [response,key,model,yes,no]=copy[lang]||copy.en;
  for(const group of groups){
    const section=document.createElement('section');
    const heading=document.createElement('h3');
    heading.textContent=group.title;
    const list=document.createElement('ol');
    for(const item of group.items){
      const li=document.createElement('li'),prompt=document.createElement('strong');
      prompt.textContent=item.prompt;
      li.style.breakInside='avoid';li.append(prompt);
      const line=(label,value,style)=>{
        const p=document.createElement('p');
        const answer=document.createElement('span');
        answer.className=style;answer.textContent=value;
        p.append(label+' · ',answer);
        li.append(p);
      };
      const join=values=>values.join(item.ordered?' → ':' · ');
      const grade=typeof item.correct==='boolean'?(item.correct?'review-correct':'review-incorrect'):'';
      line(response,join(item.answer),grade);
      if(typeof item.correct==='boolean'){
        const status=document.createElement('strong');
        status.className=grade;status.textContent=item.correct?yes:no;
        li.append(status);
      }
      if(item.expected && typeof item.correct!=='boolean'){
        const [identified,missing,extra]=feedbackCopy[lang]||feedbackCopy.en;
        const absent=item.expected.filter(word=>!item.answer.includes(word));
        line(identified,(item.expected.length-absent.length)+' / '+item.expected.length,'');
        if(absent.length)line(missing,join(absent),'review-key');
        const additional=item.answer.filter(word=>!item.expected.includes(word));
        if(additional.length)line(extra,join(additional),'review-incorrect');
      }else if(!item.expected && !item.model && typeof item.correct!=='boolean'){
        li.append(document.createTextNode((feedbackCopy[lang]||feedbackCopy.en)[3]));
      }
      if(item.expected)line(key,join(item.expected),'review-key');
      if(item.model)line(model,item.model,'review-model');
      list.append(li);
    }
    section.append(heading,list);
    parent.append(section);
  }
}

export function appendScores(parent,scores,{results,gap,test,sectionName,lang="en"}){
  const add=(tag,text,cls)=>{
    const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;parent.append(el);
  };
  add('h2',results);
  if(Number.isInteger(scores.correctGaps))add('p',gap+' · '+scores.correctGaps+' / '+scores.totalGaps,'result-score');
  if(Number.isInteger(scores.correctTest))add('p',test+' · '+(feedbackCopy[lang]||feedbackCopy.en)[4]+' · '+scores.correctTest+' / '+scores.totalTest,'result-score');
  if(scores.writtenFeedback?.length)add('p',(feedbackCopy[lang]||feedbackCopy.en)[5]+' · '+scores.writtenFeedback.length);
  if(scores.sections?.length){
    const list=document.createElement('ul');list.className='exam-breakdown';
    scores.sections.forEach((part,i)=>{
      const li=document.createElement('li');li.textContent=sectionName(part,i)+' · '+part.correct+' / '+part.total;list.append(li);
    });
    parent.append(list);
  }
}
