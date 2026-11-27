# -*- coding: utf-8 -*-
"""Writes the Siri / Shortcuts translations (assets/siri/*.xcstrings) that plugins/withSiriStrings.js
puts into the iPhone app. Phrases must keep ${applicationName} (and ${routine} where it appears)."""
import json, os

LANGS = ['es', 'fr', 'de', 'pt', 'hi', 'ja', 'zh-Hans', 'ko', 'ar', 'pl']

PHRASES = {
  "Start my ${routine} routine in ${applicationName}": ["Empieza mi rutina de ${routine} en ${applicationName}", "Lance ma routine ${routine} dans ${applicationName}", "Starte meine ${routine}-Routine in ${applicationName}", "Começar minha rotina da ${routine} no ${applicationName}", "${applicationName} में मेरा ${routine} रूटीन शुरू करो", "${applicationName}で${routine}のルーティンを始めて", "在${applicationName}开始我的${routine}流程", "${applicationName}에서 ${routine} 루틴 시작해 줘", "ابدأ روتين ${routine} في ${applicationName}", "Zacznij moją rutynę ${routine} w ${applicationName}"],
  "Start my ${routine} routine with ${applicationName}": ["Empieza mi rutina de ${routine} con ${applicationName}", "Commence ma routine ${routine} avec ${applicationName}", "Beginne meine ${routine}-Routine mit ${applicationName}", "Iniciar minha rotina da ${routine} com o ${applicationName}", "${applicationName} से मेरा ${routine} रूटीन शुरू करो", "${applicationName}で${routine}ルーティンを開始", "用${applicationName}开始${routine}流程", "${applicationName}로 ${routine} 루틴 시작", "ابدأ روتين ${routine} مع ${applicationName}", "Rozpocznij rutynę ${routine} z ${applicationName}"],
  "${applicationName} ${routine} routine": ["Rutina de ${routine} de ${applicationName}", "Routine ${routine} ${applicationName}", "${applicationName} ${routine}-Routine", "Rotina da ${routine} do ${applicationName}", "${applicationName} ${routine} रूटीन", "${applicationName} ${routine}のルーティン", "${applicationName}${routine}流程", "${applicationName} ${routine} 루틴", "روتين ${routine} في ${applicationName}", "${applicationName} rutyna ${routine}"],
  "Log water in ${applicationName}": ["Registra agua en ${applicationName}", "Note de l’eau dans ${applicationName}", "Wasser in ${applicationName} eintragen", "Registrar água no ${applicationName}", "${applicationName} में पानी दर्ज करो", "${applicationName}で水を記録", "在${applicationName}记录喝水", "${applicationName}에 물 기록해 줘", "سجّل الماء في ${applicationName}", "Zapisz wodę w ${applicationName}"],
  "Add a glass of water in ${applicationName}": ["Añade un vaso de agua en ${applicationName}", "Ajoute un verre d’eau dans ${applicationName}", "Ein Glas Wasser in ${applicationName} hinzufügen", "Adicionar um copo de água no ${applicationName}", "${applicationName} में एक गिलास पानी जोड़ो", "${applicationName}に水を1杯追加", "在${applicationName}加一杯水", "${applicationName}에 물 한 잔 추가해 줘", "أضف كوب ماء في ${applicationName}", "Dodaj szklankę wody w ${applicationName}"],
  "I drank water in ${applicationName}": ["He bebido agua en ${applicationName}", "J’ai bu de l’eau dans ${applicationName}", "Ich habe in ${applicationName} Wasser getrunken", "Bebi água no ${applicationName}", "${applicationName} में मैंने पानी पिया", "${applicationName}で水を飲んだ", "我喝了水，记在${applicationName}", "${applicationName}에 물 마셨다고 기록", "شربت ماء في ${applicationName}", "Wypiłem wodę w ${applicationName}"],
  "Reapplied sunscreen in ${applicationName}": ["Me he vuelto a poner protector en ${applicationName}", "J’ai remis de la crème solaire dans ${applicationName}", "Sonnencreme in ${applicationName} nachgecremt", "Reapliquei protetor no ${applicationName}", "${applicationName} में सनस्क्रीन दोबारा लगाया", "${applicationName}で日焼け止めを塗り直した", "在${applicationName}记录补涂防晒", "${applicationName}에 선크림 덧발랐다고 기록", "أعدت وضع واقي الشمس في ${applicationName}", "Ponownie nałożyłem krem z filtrem w ${applicationName}"],
  "Log sunscreen in ${applicationName}": ["Registra protector solar en ${applicationName}", "Note la crème solaire dans ${applicationName}", "Sonnencreme in ${applicationName} eintragen", "Registrar protetor no ${applicationName}", "${applicationName} में सनस्क्रीन दर्ज करो", "${applicationName}で日焼け止めを記録", "在${applicationName}记录防晒", "${applicationName}에 선크림 기록", "سجّل واقي الشمس في ${applicationName}", "Zapisz krem z filtrem w ${applicationName}"],
  "Show today in ${applicationName}": ["Muestra hoy en ${applicationName}", "Affiche aujourd’hui dans ${applicationName}", "Zeige heute in ${applicationName}", "Mostrar hoje no ${applicationName}", "${applicationName} में आज दिखाओ", "${applicationName}で今日を表示", "在${applicationName}显示今天", "${applicationName}에서 오늘 보여 줘", "اعرض اليوم في ${applicationName}", "Pokaż dziś w ${applicationName}"],
  "Open my routine in ${applicationName}": ["Abre mi rutina en ${applicationName}", "Ouvre ma routine dans ${applicationName}", "Öffne meine Routine in ${applicationName}", "Abrir minha rotina no ${applicationName}", "${applicationName} में मेरा रूटीन खोलो", "${applicationName}でルーティンを開いて", "在${applicationName}打开我的流程", "${applicationName}에서 내 루틴 열어 줘", "افتح روتيني في ${applicationName}", "Otwórz moją rutynę w ${applicationName}"],
}

WORDS = {
  "Start a routine": ["Empezar una rutina", "Lancer une routine", "Routine starten", "Começar uma rotina", "रूटीन शुरू करें", "ルーティンを始める", "开始流程", "루틴 시작", "ابدأ روتينًا", "Zacznij rutynę"],
  "Opens the routine step by step, with timers.": ["Abre la rutina paso a paso, con temporizadores.", "Ouvre la routine étape par étape, avec minuteurs.", "Öffnet die Routine Schritt für Schritt, mit Timern.", "Abre a rotina passo a passo, com temporizadores.", "रूटीन को कदम-दर-कदम, टाइमर के साथ खोलता है।", "タイマー付きでルーティンを1ステップずつ開きます。", "按步骤打开流程，带计时器。", "타이머와 함께 루틴을 한 단계씩 열어요.", "يفتح الروتين خطوة بخطوة مع مؤقتات.", "Otwiera rutynę krok po kroku, z minutnikami."],
  "Log water": ["Registrar agua", "Noter de l’eau", "Wasser eintragen", "Registrar água", "पानी दर्ज करें", "水を記録", "记录喝水", "물 기록", "سجّل الماء", "Zapisz wodę"],
  "Adds a glass of water to today.": ["Añade un vaso de agua a hoy.", "Ajoute un verre d’eau à aujourd’hui.", "Fügt heute ein Glas Wasser hinzu.", "Adiciona um copo de água a hoje.", "आज में एक गिलास पानी जोड़ता है।", "今日に水を1杯追加します。", "为今天加一杯水。", "오늘에 물 한 잔을 추가해요.", "يضيف كوب ماء إلى اليوم.", "Dodaje szklankę wody do dzisiaj."],
  "Reapplied sunscreen": ["Protector solar reaplicado", "Crème solaire remise", "Sonnencreme nachgecremt", "Protetor reaplicado", "सनस्क्रीन दोबारा लगाया", "日焼け止めを塗り直した", "已补涂防晒", "선크림 덧바름", "أعدت وضع واقي الشمس", "Ponownie nałożony filtr"],
  "Logs that you just put sunscreen on again.": ["Registra que acabas de volver a ponerte protector.", "Note que tu viens de remettre de la crème solaire.", "Trägt ein, dass du gerade nachgecremt hast.", "Registra que você acabou de reaplicar protetor.", "दर्ज करता है कि आपने अभी सनस्क्रीन दोबारा लगाया।", "日焼け止めを塗り直したことを記録します。", "记录你刚刚补涂了防晒。", "방금 선크림을 덧발랐다고 기록해요.", "يسجّل أنك وضعت واقي الشمس مجددًا الآن.", "Zapisuje, że właśnie ponownie nałożyłeś filtr."],
  "Open Today": ["Abrir Hoy", "Ouvrir Aujourd’hui", "Heute öffnen", "Abrir Hoje", "आज खोलें", "今日を開く", "打开今天", "오늘 열기", "افتح اليوم", "Otwórz Dziś"],
  "Shows today's routines.": ["Muestra las rutinas de hoy.", "Affiche les routines du jour.", "Zeigt die heutigen Routinen.", "Mostra as rotinas de hoje.", "आज के रूटीन दिखाता है।", "今日のルーティンを表示します。", "显示今天的流程。", "오늘의 루틴을 보여 줘요.", "يعرض روتينات اليوم.", "Pokazuje dzisiejsze rutyny."],
  "Routine": ["Rutina", "Routine", "Routine", "Rotina", "रूटीन", "ルーティン", "流程", "루틴", "روتين", "Rutyna"],
  "Millilitres": ["Mililitros", "Millilitres", "Milliliter", "Mililitros", "मिलीलीटर", "ミリリットル", "毫升", "밀리리터", "مليلتر", "Mililitry"],
  "Morning": ["mañana", "du matin", "Morgen", "manhã", "सुबह", "朝", "早晨", "아침", "الصباح", "poranny"],
  "Night": ["noche", "du soir", "Abend", "noite", "रात", "夜", "晚上", "밤", "الليل", "wieczorny"],
  "Health": ["salud", "santé", "Gesundheit", "saúde", "सेहत", "健康", "健康", "건강", "الصحة", "zdrowie"],
  "Start routine": ["Empezar rutina", "Lancer la routine", "Routine starten", "Começar rotina", "रूटीन शुरू", "ルーティン開始", "开始流程", "루틴 시작", "ابدأ الروتين", "Zacznij rutynę"],
  "Reapplied SPF": ["SPF reaplicado", "SPF remis", "SPF nachgecremt", "FPS reaplicado", "SPF दोबारा लगाया", "SPFを塗り直した", "已补涂防晒", "SPF 덧바름", "أعدت وضع SPF", "Filtr ponownie"],
  "Today": ["Hoy", "Aujourd’hui", "Heute", "Hoje", "आज", "今日", "今天", "오늘", "اليوم", "Dziś"],
}

def catalog(table):
  out = {"sourceLanguage": "en", "strings": {}, "version": "1.0"}
  for key, vals in table.items():
    assert len(vals) == len(LANGS), key
    out["strings"][key] = {"localizations": {l: {"stringUnit": {"state": "translated", "value": v}} for l, v in zip(LANGS, vals)}}
  return out

here = os.path.dirname(os.path.abspath(__file__))
dst = os.path.join(here, '..', 'assets', 'siri')
for name, table in (("AppShortcuts.xcstrings", PHRASES), ("Localizable.xcstrings", WORDS)):
  for k, vals in table.items():
    if '${applicationName}' in k: assert all('${applicationName}' in v for v in vals), k
    if '${routine}' in k: assert all('${routine}' in v for v in vals), k
  with open(os.path.join(dst, name), 'w', encoding='utf-8') as f:
    json.dump(catalog(table), f, ensure_ascii=False, indent=2)
print('ok')
