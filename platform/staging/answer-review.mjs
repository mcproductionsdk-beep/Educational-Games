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
export function appendReview(parent,groups,lang,testSections=0){
  const [response,key,model,yes,no]=copy[lang]||copy.en;
  let nextQuestion=1;
  for(const [index,group] of groups.entries()){
    const section=document.createElement('section');
    const heading=document.createElement('h3');
    heading.textContent=group.title;
    const list=document.createElement('ol');
    if(index>=groups.length-testSections){
      list.start=nextQuestion;
      nextQuestion+=group.items.length;
    }
    for(const item of group.items){
      const li=document.createElement('li'),prompt=document.createElement('strong');
      prompt.textContent=item.prompt;
      li.append(prompt);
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
      if(item.expected)line(key,join(item.expected),'review-key');
      if(item.model)line(model,item.model,'review-model');
      list.append(li);
    }
    section.append(heading,list);
    parent.append(section);
  }
}

const scoreCopy={
  en:['Test results','Auto-marked questions','Unmarked','Combined test score','Pending'],
  es:['Resultados de la prueba','Preguntas de corrección automática','Sin calificar','Puntuación total de la prueba','Pendiente'],
  de:['Testergebnisse','Automatisch bewertete Fragen','Nicht bewertet','Gesamtpunktzahl','Ausstehend'],
  da:['Testresultater','Automatisk bedømte spørgsmål','Ikke bedømt','Samlet testscore','Afventer'],
  sv:['Testresultat','Automatiskt rättade frågor','Ej rättat','Sammanlagt testresultat','Väntar'],
  nb:['Testresultater','Automatisk vurderte spørsmål','Ikke vurdert','Samlet testresultat','Avventer'],
  fr:['Résultats du test','Questions corrigées automatiquement','Non corrigé','Score total du test','En attente'],
  it:['Risultati del test','Domande corrette automaticamente','Da correggere','Punteggio totale del test','In attesa']
};
const writtenCopy={
  en:'Written responses',
  es:'Respuestas escritas',
  de:'Schriftliche Antworten',
  da:'Skriftlige svar',
  sv:'Skriftliga svar',
  nb:'Skriftlige svar',
  fr:'Réponses écrites',
  it:'Risposte scritte',
};
export function appendScores(parent,scores,{results,gap,sectionName,lang='en'}){
  const [testResults,automatic,unmarked,combined,pending]=scoreCopy[lang]||scoreCopy.en;
  const add=(tag,text,cls)=>{
    const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;parent.append(el);
  };
  if(Number.isInteger(scores.correctGaps)){
    add('h2',results);
    add('p',gap+' · '+scores.correctGaps+' / '+scores.totalGaps,'result-score');
  }
  if(!Number.isInteger(scores.correctTest)||!Number.isInteger(scores.totalTest))return;
  add('h2',testResults);
  add('p',automatic+' · '+scores.correctTest+' / '+scores.totalTest,'result-score');
  if(scores.sections?.length){
    const list=document.createElement('ul');list.className='exam-breakdown';
    scores.sections.forEach((part,i)=>{
      const li=document.createElement('li');li.textContent=sectionName(part,i)+' · '+part.correct+' / '+part.total;list.append(li);
    });
    parent.append(list);
  }
  const marks=scores.writtenFeedback?.map(item=>scores.manualMarks?.[item.number])||[];
  if(!marks.length)return;
  const complete=marks.every(mark=>mark===0||mark===1);
  const awarded=marks.reduce((sum,mark)=>sum+(mark===1?1:0),0);
  add('p',(writtenCopy[lang]||writtenCopy.en)+' · '+(complete?awarded+' / '+marks.length:unmarked),
    complete?'result-score':'result-score review-incorrect');
  add('p',combined+' · '+(complete?(scores.correctTest+awarded)+' / '+(scores.totalTest+marks.length):pending),'result-score');
}
