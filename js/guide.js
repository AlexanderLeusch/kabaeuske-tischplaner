(() => {
  const panel = document.getElementById('view-anleitung');
  const steps = [
    ['Daten laden','Wähle im Saalplan die Vorstellung und klicke auf „Laden & verteilen“. Alle Gäste bekommen automatisch einen Tisch, im gebuchten Bereich, falls sie einen gewählt haben. Mit „Als Excel speichern“ erhältst du dieselben Daten als Gästeliste. Du kannst sie bearbeiten und unter „Excel-Import“ wieder öffnen. Ein Import ersetzt die lokale Planung. Sichere sie vorher über „Excel“.','<b>Excel</b><span>Gästeliste</span>'],
    ['Saal vorbereiten','Prüfe die Namen, Gruppen und Sitzwünsche. Unter „Tische“ siehst du die Kapazitäten. Die Online-Reservierung verwendet immer den Standardsaal.','<b>18</b><span>Tische · 136 Plätze</span>'],
    ['Gäste verteilen','Bei Bedarf kannst du über „Automatisch verteilen“ neu planen. Klicke auf einen Tisch, um seine Gäste zu sehen. In der Ansicht „Plan“ ziehst du einen Namen auf einen anderen Tisch oder öffnest die Gastdetails. Der gebuchte Bereich gilt dabei als feste Vorgabe.','<div class="guide-table">'+KabFurniture.tischSvg({nr:8,cap:7})+'</div>'],
    ['Prüfen und ausgeben','Kontrolliere offene Wünsche, Konflikte und die Zahl der Gäste ohne Tisch. Die Planung ist eine lokale Kopie. Lade nach Buchungsschluss den aktuellen Stand, verteile die Plätze und exportiere oder drucke das Ergebnis. Melde dich anschließend ab.','<b>✓</b><span>Excel · Druck</span>']
  ];
  const films = [
    ['tischzuteilung','Automatische Tischzuteilung','So verteilt der Tischplaner die Gäste · 1,5 Minuten']
  ];
  panel.querySelector('h1').textContent = 'Tischplanung in ' + steps.length + ' Schritten';
  panel.querySelector('.intro-text p').textContent = 'Von der Gästeliste zum fertigen Saalplan.';
  panel.querySelector('.guide-films').innerHTML = films.map(([file,title,text]) =>
    `<figure><video controls preload="none" playsinline poster="videos/${file}.jpg" src="videos/${file}.mp4" aria-label="Video ohne Ton: ${title}"></video><figcaption><strong>${title}</strong>${text}</figcaption></figure>`).join('');
  panel.querySelector('ol').innerHTML = steps.map(([title,text,visual],i) =>
    `<li><div class="step-number">Schritt <b>${i+1}</b></div><div><h2>${title}</h2><p>${text}</p></div><div class="guide-visual" aria-hidden="true">${visual}</div></li>`).join('');
})();
