const RATES_BY_YEAR = {
  "2026": {
    label: "2026",
    mrpMain: 4325,
    mrpSpecial: 4325,
    mzp: 85000,
    bdo: 17697,
    soMin: 4250,
    soMax: 29750,
    opvrRate: 0.035,
    opvrMin: 2975,
    opvrMax: 148750,
    ipPay: 21675,
    unifiedPay: "24,8%",
    vatThreshold: 10000 * 4325,
    simplifiedLimit: 600000 * 4325
  },
  "2027": {
    label: "2027",
    mrpMain: 4693,
    mrpSpecial: 4325,
    mzp: 110000,
    bdo: 17697,
    soMin: 5500,
    soMax: 38500,
    opvrRate: 0.045,
    opvrMin: 4950,
    opvrMax: 247500,
    ipPay: 29150,
    unifiedPay: "25,8% (ИПН 7%, ОПВР 17,4%)",
    vatThreshold: 46930000,
    simplifiedLimit: 2815800000
  }
};

let activeRateYear = localStorage.getItem("kbp_rate_year") || "2026";
if (!RATES_BY_YEAR[activeRateYear]) activeRateYear = "2026";

let MRP = RATES_BY_YEAR[activeRateYear].mrpMain;
let MRP_SPECIAL = RATES_BY_YEAR[activeRateYear].mrpSpecial;
let DEDUCTION_30MRP = 30 * MRP;

function getActiveMrp(mode = "main") {
  const cfg = RATES_BY_YEAR[activeRateYear] || RATES_BY_YEAR["2026"];
  return mode === "special" ? cfg.mrpSpecial : cfg.mrpMain;
}

// 1. База проводок
const POSTINGS = [
  // ЗП и налоги
  { cat: "ЗП и налоги", name: "Начисление З/П", spec: "111, 131, 132", dt: "7010", kt: "3241", note: "Оплата: 3241 – 1091" },
  { cat: "ЗП и налоги", name: "ОПВ 10%", spec: "111, 131", dt: "3241", kt: "3142", note: "Перечисление: 3142 – 1091" },
  { cat: "ЗП и налоги", name: "ИПН (ЗП−ОПВ−ВОСМС−30 МРП)×10%", spec: "111, 131", dt: "3241", kt: "3121", note: "Перечисление: 3121 – 1091" },
  { cat: "ЗП и налоги", name: "Исполнительный лист (%)", spec: "111, 131", dt: "3241", kt: "3242", note: "Перечисление: 3242 – 1091" },
  { cat: "ЗП и налоги", name: "Профсоюз 1%", spec: "111, 131", dt: "3241", kt: "3245", note: "Перечисление: 3245 – 1091" },
  { cat: "ЗП и налоги", name: "Нур-Отан / Аманат", spec: "111, 131", dt: "3241", kt: "3248", note: "Перечисление: 3248 – 1091" },
  { cat: "ЗП и налоги", name: "Начисление СН 6%", spec: "121, 135", dt: "7040", kt: "3122", note: "Перечисление: 3122 – 1091" },
  { cat: "ЗП и налоги", name: "Начисление СО 5%", spec: "122, 135", dt: "7040", kt: "3141", note: "Перечисление: 3141 – 1091" },
  { cat: "ЗП и налоги", name: "ООСМС 3%", spec: "124, 135", dt: "7150", kt: "3151", note: "Перечисление: 3151 – 1091" },
  { cat: "ЗП и налоги", name: "ВОСМС 2%", spec: "111, 131", dt: "3152", kt: "1091", note: "Перечисление удержанного ВОСМС" },
  { cat: "ЗП и налоги", name: "ОПВР 3,5%", spec: "116", dt: "7032", kt: "3144", note: "Обязательные пенсионные взносы работодателя" },

  // Больничный и подотчет
  { cat: "Больничный и подотчет", name: "Начисление Б/л", spec: "121, 135", dt: "3244", kt: "3241", note: "Макс. 25 МРП (108 125 ₸)" },
  { cat: "Больничный и подотчет", name: "Зачет Б/л за счет СН", spec: "121, 135", dt: "3122", kt: "3244", note: "Уменьшение СН" },
  { cat: "Больничный и подотчет", name: "Перечисление Б/л", spec: "121, 135", dt: "3241", kt: "1091", note: "Выплата работнику" },
  { cat: "Больничный и подотчет", name: "Перечисление подотчетных сумм", spec: "136, 161, 162", dt: "1261", kt: "1091", note: "Выдача ДС подотчет" },
  { cat: "Больничный и подотчет", name: "Начисление подотчетных сумм", spec: "136, 161, 162", dt: "7070", kt: "1261", note: "Расходы на командировки" },
  { cat: "Больничный и подотчет", name: "Перечисление на корп. счет", spec: "161, 162", dt: "1020", kt: "1091", note: "Командировочные расходы" },
  { cat: "Больничный и подотчет", name: "Подотчет из кассы", spec: "—", dt: "1261", kt: "1010", note: "Выдача наличными" },
  { cat: "Больничный и подотчет", name: "Канцтовары от подотчетного лица", spec: "149", dt: "1316", kt: "1261", note: "Оприходование запасов" },

  // КСН (1040)
  { cat: "КСН (1040)", name: "С КСН платных услуг → в кассу ГУ", spec: "—", dt: "1010", kt: "1042", note: "Пополнение кассы" },
  { cat: "КСН (1040)", name: "Поступления от спонсоров", spec: "—", dt: "1041", kt: "6050", note: "Спонсорская деятельность" },
  { cat: "КСН (1040)", name: "Поступление от покупателей", spec: "—", dt: "1042", kt: "1230", note: "Платные услуги" },
  { cat: "КСН (1040)", name: "КСН временного размещения денег", spec: "—", dt: "1043", kt: "3271", note: "Депозит 3%" },
  { cat: "КСН (1040)", name: "Налоговые поступления в бюджет", spec: "—", dt: "1046", kt: "1292", note: "" },
  { cat: "КСН (1040)", name: "Неналоговые поступления в бюджет", spec: "—", dt: "1046", kt: "1293", note: "" },
  { cat: "КСН (1040)", name: "С КСН → поставщикам", spec: "—", dt: "3210", kt: "1042", note: "Оплата услуг/товаров" },
  { cat: "КСН (1040)", name: "Возврат с КСН врем. размещения", spec: "—", dt: "3271", kt: "1043", note: "" },
  { cat: "КСН (1040)", name: "Возврат излишне уплач. налогов", spec: "—", dt: "3281", kt: "1046", note: "НДС: 3282–1046" },

  // ТМЗ и поступления
  { cat: "ТМЗ и поступления", name: "Приобретение медикаментов", spec: "142", dt: "1313", kt: "3210", note: "Списание: 7060 – 1300" },
  { cat: "ТМЗ и поступления", name: "Приобретение продуктов питания", spec: "141", dt: "1314", kt: "3210", note: "" },
  { cat: "ТМЗ и поступления", name: "Приобретение ГСМ", spec: "144", dt: "1315", kt: "3210", note: "" },
  { cat: "ТМЗ и поступления", name: "Приобретение прочих запасов", spec: "149", dt: "1316", kt: "3210", note: "Хоз. материалы" },
  { cat: "ТМЗ и поступления", name: "Спецодежда (списание)", spec: "143", dt: "7060", kt: "1317", note: "Предметы инд. пользования" },
  { cat: "ТМЗ и поступления", name: "Оплата коммунальных услуг", spec: "151", dt: "7080", kt: "3210", note: "В спр. также 3210–7020" },
  { cat: "ТМЗ и поступления", name: "Оплата услуг связи", spec: "152", dt: "7080", kt: "3210", note: "" },
  { cat: "ТМЗ и поступления", name: "Оплата транспортных услуг", spec: "153", dt: "7140", kt: "3210", note: "" },
  { cat: "ТМЗ и поступления", name: "Оплата прочих услуг и работ", spec: "159", dt: "7140", kt: "3210", note: "" },
  { cat: "ТМЗ и поступления", name: "Текущий ремонт", spec: "159", dt: "3210", kt: "7090", note: "" },

  // ОС и ДА
  { cat: "ОС и ДА", name: "Перечисление ДА", spec: "411, 414, 419", dt: "3210", kt: "1091", note: "Оплата поставщику" },
  { cat: "ОС и ДА", name: "Поступление счет-фактура ДА", spec: "411, 414, 419", dt: "2300", kt: "3210", note: "Здания 2320, Авто 2350, Обор. 2360" },
  { cat: "ОС и ДА", name: "Амортизация ОС / ДА", spec: "411, 414, 419", dt: "7110 / 2300", kt: "2391", note: "Закрытие месяца" },
  { cat: "ОС и ДА", name: "Списание ОС / ДА", spec: "411, 414, 419", dt: "7420", kt: "2300 / 2360", note: "" },
  { cat: "ОС и ДА", name: "Кап. ремонт / модернизация", spec: "421", dt: "2411", kt: "3210", note: "Незавершенное строительство" },
  { cat: "ОС и ДА", name: "Увеличение стоимости ОС после модернизации", spec: "421, 431", dt: "2330", kt: "2411", note: "К учету" },

  // Финансирование
  { cat: "Финансирование", name: "Текущая деятельность", spec: "111–722", dt: "6010", kt: "1091", note: "МЕМО 2" },
  { cat: "Финансирование", name: "Капитальные вложения", spec: "411–414, 419, 42x", dt: "6020", kt: "1092", note: "МЕМО 2" },
  { cat: "Финансирование", name: "Трансферты (финансирование)", spec: "322", dt: "6031", kt: "1093", note: "МЕМО 2" },
  { cat: "Финансирование", name: "Субсидии", spec: "311", dt: "6040", kt: "1094", note: "МЕМО 3" }
];

// 2. Ставки налогов по категориям
const TAX_CATEGORIES = [
  ["Обычный сотрудник", "10%", "(ЗП−ОПВ−30МРП−ВОСМС)×10%", "2%", "(ЗП−ОПВ)×5%", "(ЗП−ОПВ−ВОСМС)×6%", "3%", "3,5%"],
  ["Родитель, опекун (Инв.)", "10%", "Вычет 882 МРП/год", "2%", "(ЗП−ОПВ)×5%", "(ЗП−ОПВ−ВОСМС)×6%", "3%", "3,5%"],
  ["Инвалид 1–2 гр. (Срок)", "10%", "Вычет 5000 МРП/год", "0", "0", "(ЗП−ОПВ−ВОСМС)×6%", "0", "3,5%"],
  ["Инвалид 3 гр. (Срок)", "10%", "Вычет 882 МРП/год", "0", "0", "(ЗП−ОПВ−ВОСМС)×6%", "0", "3,5%"],
  ["Инвалид 1–2 гр. (Б/с)", "0", "Вычет 5000 МРП/год", "0", "0", "(ЗП−ОПВ−ВОСМС)×6%", "0", "0"],
  ["Инвалид 3 гр. (Б/с)", "0", "Вычет 882 МРП/год", "0", "0", "(ЗП−ОПВ−ВОСМС)×6%", "0", "0"],
  ["Пенсионер по возрасту", "0", "(ЗП−ОПВ−30МРП−ВОСМС)×10%", "0", "0", "(ЗП−ОПВ−ВОСМС)×6%", "0", "0"],
  ["Пенсионер по выслуге лет", "0", "(ЗП−ОПВ−30МРП−ВОСМС)×10%", "0", "(ЗП−ОПВ)×5%", "(ЗП−ОПВ−ВОСМС)×6%", "0", "0"],
  ["Студент", "0", "(ЗП−ОПВ−30МРП−ВОСМС)×10%", "0", "(ЗП−ОПВ)×5%", "(ЗП−ОПВ−ВОСМС)×6%", "0", "0"],
  ["Многодетная мать с медалью", "0", "(ЗП−ОПВ−30МРП−ВОСМС)×10%", "0", "(ЗП−ОПВ)×5%", "(ЗП−ОПВ−ВОСМС)×6%", "0", "0"]
];

// 3. Специфики
const SPECIFICS = [
  ["111", "Оплата труда"],
  ["112", "Дополнительные денежные выплаты"],
  ["113", "Компенсационные выплаты"],
  ["116", "ОПВР"],
  ["121", "Социальный налог (СН)"],
  ["122", "Социальные отчисления (СО)"],
  ["123", "Взносы на обязательное страхование (ВОС)"],
  ["124", "Отчисления на ОСМС (ООСМС)"],
  ["131", "Оплата труда технического персонала"],
  ["135", "Взносы работодателя по тех. персоналу"],
  ["136", "Командировочные тех. персонала"],
  ["141", "Приобретение продуктов питания (ТМЗ)"],
  ["142", "Приобретение медикаментов"],
  ["143", "Спецформа и ее ремонт"],
  ["144", "Приобретение топлива (ГСМ)"],
  ["149", "Приобретение прочих запасов"],
  ["151", "Оплата коммунальных услуг"],
  ["152", "Оплата услуг связи"],
  ["153", "Оплата транспортных услуг"],
  ["154", "Оплата аренды за помещение"],
  ["159", "Оплата прочих услуг и работ"],
  ["161", "Командировка (внутри страны)"],
  ["162", "Командировка (за рубеж)"],
  ["163", "Фонд всеобщего обяз. ср. образования"],
  ["167", "Особые затраты"],
  ["169", "Прочие текущие затраты"],
  ["311", "Субсидии юридическим лицам"],
  ["322", "Трансферты физическим лицам"],
  ["331", "Субвенции (целевые)"],
  ["338", "Возврат целевых трансфертов"],
  ["411", "Приобретение земли"],
  ["412", "Приобретение зданий, сооружений"],
  ["413", "Приобретение транспортных средств"],
  ["414", "Приобретение машин, оборудования"],
  ["418", "Материально-техническое оснащение"],
  ["419", "Приобретение прочих основных средств"],
  ["421", "Кап. ремонт / модернизация"],
  ["431", "Строительство объектов и реконструкция"]
];

const MEMOS = [
  "1) Кассовые операции", "2) Доход — расход", "3) КСН", "4) ЖОҚ",
  "5) ЗП и стипендия", "6) Поставщик", "7) Аванс платеж (1410–1420)", "8) Командировка",
  "9) Основные средства (2300)", "10) Спецодежда", "11) Продукты (приход)", "12) Продукты (расход)",
  "13) Запасы (1300)", "14) Родительская плата", "15) Доход необменных опер.", "16) Реализация (6110)",
  "17) Управление активом (6210–6220)", "18) Прочие доходы (6300)", "19) Операц. расход (7000–7200)", "20) Бюджетные платежи"
];

const DDS_ROWS = [
  ["Выплаты по ЗП", "ЗП, отпускные, премия, Б/л, леч. пос.", "3241"],
  ["Налоги в бюджет", "ИПН / СН / Эмиссия", "3121 / 3122 / 3123"],
  ["Поставщикам за услуги", "Услуги, ТМЗ", "3210"],
  ["Долгосрочные активы", "Поставщики 400 специфики (414 и др.)", "3210–1092"],
  ["Командировочные", "Подотчетные лица", "1261"],
  ["Профвзносы / Нур-Отан", "Удержания из ЗП", "3245 / 3248"],
  ["СО / ОСМС", "Отчисления", "3141 / 3151"],
  ["КСН Депозит", "Временное размещение", "1043–3271"],
  ["КСН МСУ", "Местное самоуправление", "1044–6083"],
  ["Кап. вложения", "Финансирование", "6020–1092"],
  ["Субсидии (311)", "Поступление", "6040–1094"]
];

// 4. 3 уровня по 30 вопросов (каскадный доступ: строго 30/30)
const QUIZ_LEVELS = {
  1: {
    id: 1,
    title: "Уровень 1 · Лёгкий",
    shortDesc: "Базовые проводки, счета, МРП, специфики и ключевые приказы.",
    questions: [
      { cat: "Проводки", q: "Какая проводка отражает начисление заработной платы?", opts: ["Дт 7010 – Кт 3241", "Дт 3241 – Кт 7010", "Дт 7040 – Кт 3122", "Дт 3241 – Кт 1091"], a: 0 },
      { cat: "Проводки", q: "Какая проводка отражает удержание ОПВ 10%?", opts: ["Дт 3241 – Кт 3121", "Дт 3241 – Кт 3142", "Дт 7040 – Кт 3141", "Дт 3142 – Кт 7010"], a: 1 },
      { cat: "Проводки", q: "Какой счет кредитуется при удержании ИПН из ЗП?", opts: ["3122", "3121", "3142", "3152"], a: 1 },
      { cat: "Специфики", q: "Какая специфика используется для оплаты труда основного персонала?", opts: ["112", "111", "121", "131"], a: 1 },
      { cat: "Специфики", q: "Какая специфика соответствует ОПВР (3,5%)?", opts: ["113", "116", "124", "135"], a: 1 },
      { cat: "Специфики", q: "Какая специфика отвечает за приобретение ГСМ?", opts: ["141", "142", "144", "149"], a: 2 },
      { cat: "Счета", q: "Какому счету соответствует Топливо (ГСМ) в группе ТМЗ?", opts: ["1313", "1314", "1315", "1316"], a: 2 },
      { cat: "Счета", q: "Какому счету соответствуют Продукты питания?", opts: ["1313", "1314", "1316", "1319"], a: 1 },
      { cat: "Счета", q: "Какому счету соответствуют Медикаменты?", opts: ["1311", "1312", "1313", "1314"], a: 2 },
      { cat: "Проводки", q: "Какая проводка делается при начислении социального налога (СН 6%)?", opts: ["Дт 7040 – Кт 3122", "Дт 7040 – Кт 3141", "Дт 7150 – Кт 3151", "Дт 3241 – Кт 3122"], a: 0 },
      { cat: "Проводки", q: "Какая проводка отражает начисление СО 5%?", opts: ["Дт 7040 – Кт 3122", "Дт 7040 – Кт 3141", "Дт 7032 – Кт 3144", "Дт 3241 – Кт 3141"], a: 1 },
      { cat: "Проводки", q: "Какая проводка используется для начисления ООСМС 3%?", opts: ["Дт 7150 – Кт 3151", "Дт 7040 – Кт 3152", "Дт 3152 – Кт 1091", "Дт 3241 – Кт 3151"], a: 0 },
      { cat: "Налоги", q: "Чему равен стандартный ежемесячный вычет по ИПН (30 МРП) при МРП 4 325 ₸?", opts: ["108 125 ₸", "129 750 ₸", "140 790 ₸", "90 000 ₸"], a: 1 },
      { cat: "Налоги", q: "Какой максимальный размер больничного в месяц (кроме производственной травмы)?", opts: ["15 МРП", "25 МРП (108 125 ₸)", "30 МРП", "50 МРП"], a: 1 },
      { cat: "Налоги", q: "Сколько процентов составляет ОПВР?", opts: ["1,5%", "2,5%", "3,5%", "5%"], a: 2 },
      { cat: "Налоги", q: "Платит ли ОПВ пенсионер по возрасту?", opts: ["Да, 10%", "Нет, 0%", "Только 5%", "По желанию"], a: 1 },
      { cat: "Специфики", q: "Какая специфика используется для оплаты коммунальных услуг?", opts: ["151", "152", "153", "159"], a: 0 },
      { cat: "Специфики", q: "Какая специфика отвечает за приобретение машин и оборудования?", opts: ["411", "412", "413", "414"], a: 3 },
      { cat: "Специфики", q: "Какая специфика используется для командировок внутри страны?", opts: ["136", "161", "162", "169"], a: 1 },
      { cat: "Специфики", q: "Какая специфика обозначает субсидии юридическим лицам?", opts: ["311", "322", "331", "338"], a: 0 },
      { cat: "Приказы", q: "Какой приказ утверждает План счетов бухучета государственных учреждений РК?", opts: ["Приказ № 170", "Приказ № 393", "Приказ № 1193", "Приказ № 409"], a: 0 },
      { cat: "Приказы", q: "Какой приказ регулирует систему оплаты труда гражданских служащих?", opts: ["Приказ № 170", "Приказ № 393", "Приказ № 1193", "Приказ № 1127"], a: 2 },
      { cat: "4-20", q: "Что означает знак «–» (минус) при сверке формы 4-20?", opts: ["Переплата", "Счет к оплате отсутствует / не проведен", "Возврат не посажен", "Все верно"], a: 1 },
      { cat: "4-20", q: "Какой код отчета используют для возврата по ЗП?", opts: ["5-15А", "5-17", "5-56", "2-38"], a: 2 },
      { cat: "4-20", q: "Какой код отчета используется для возврата СН и ИПН?", opts: ["5-56", "5-57", "2-38", "4-09"], a: 2 },
      { cat: "КСН", q: "Какой счет отвечает за КСН временного размещения денег (депозит 3%)?", opts: ["1041", "1042", "1043", "1046"], a: 2 },
      { cat: "ОС", q: "Какой счет используется для учета транспортных средств?", opts: ["2320", "2340", "2350", "2360"], a: 2 },
      { cat: "ОС", q: "Какой счет кредитуется при начислении амортизации ОС?", opts: ["2360", "2391", "2411", "7110"], a: 1 },
      { cat: "МЕМО", q: "Какой номер мемориального ордера (МЕМО) соответствует «ЗП и стипендия»?", opts: ["МЕМО 1", "МЕМО 3", "МЕМО 5", "МЕМО 9"], a: 2 },
      { cat: "Памятка", q: "Сколько дней отпуска положено в месяц техперсоналу при расчете компенсации?", opts: ["1,5 дня", "2 дня", "2,5 дня", "3 дня"], a: 1 }
    ]
  },
  2: {
    id: 2,
    title: "Уровень 2 · Средний",
    shortDesc: "Удержания, больничные, КСН, подотчёт, спецификации и проверки 4-20.",
    questions: [
      { cat: "ЗП и налоги", q: "Какая проводка отражает перечисление удержанного ВОСМС?", opts: ["Дт 3152 – Кт 1091", "Дт 7150 – Кт 3151", "Дт 3241 – Кт 3152", "Дт 1091 – Кт 3152"], a: 0 },
      { cat: "ЗП и налоги", q: "Какая проводка отражает удержание профсоюзного взноса 1%?", opts: ["Дт 3241 – Кт 3242", "Дт 3241 – Кт 3245", "Дт 3241 – Кт 3248", "Дт 3245 – Кт 1091"], a: 1 },
      { cat: "ЗП и налоги", q: "Какой счет используется для удержаний по исполнительному листу?", opts: ["3241", "3242", "3245", "3248"], a: 1 },
      { cat: "Больничный", q: "Какая проводка отражает зачет больничного листа за счет СН?", opts: ["Дт 3244 – Кт 3241", "Дт 3122 – Кт 3244", "Дт 3241 – Кт 1091", "Дт 7040 – Кт 3122"], a: 1 },
      { cat: "Подотчет", q: "Какая проводка оформляется при выдаче подотчетных сумм из кассы?", opts: ["Дт 1261 – Кт 1091", "Дт 1261 – Кт 1010", "Дт 7070 – Кт 1261", "Дт 1010 – Кт 1261"], a: 1 },
      { cat: "Подотчет", q: "Какой проводкой приходуются канцтовары от подотчетного лица (спец. 149)?", opts: ["Дт 1316 – Кт 1261", "Дт 1261 – Кт 1316", "Дт 7070 – Кт 1316", "Дт 1315 – Кт 1261"], a: 0 },
      { cat: "КСН", q: "Какой проводкой пополняется касса ГУ с КСН платных услуг?", opts: ["Дт 1042 – Кт 1010", "Дт 1010 – Кт 1042", "Дт 1041 – Кт 6050", "Дт 3210 – Кт 1042"], a: 1 },
      { cat: "КСН", q: "Какая проводка отражает поступления от спонсоров?", opts: ["Дт 1042 – Кт 1230", "Дт 1041 – Кт 6050", "Дт 1046 – Кт 1292", "Дт 1043 – Кт 3271"], a: 1 },
      { cat: "КСН", q: "Какой счет используется при возврате излишне уплаченного НДС с КСН?", opts: ["3281", "3282", "3271", "1293"], a: 1 },
      { cat: "ТМЗ", q: "Какой счет кредитуется при приобретении ТМЗ у поставщика?", opts: ["1091", "3210", "3241", "6010"], a: 1 },
      { cat: "ТМЗ", q: "Какая проводка соответствует списанию спецодежды (спец. 143)?", opts: ["Дт 1317 – Кт 3210", "Дт 7060 – Кт 1317", "Дт 7080 – Кт 1317", "Дт 7140 – Кт 1317"], a: 1 },
      { cat: "Услуги", q: "Какая специфика используется для аренды помещения?", opts: ["151", "152", "154", "159"], a: 2 },
      { cat: "Услуги", q: "Какая специфика используется для оплаты услуг связи?", opts: ["151", "152", "153", "159"], a: 1 },
      { cat: "ОС", q: "Какой счет отражает незавершенное строительство / кап. ремонт (спец. 421)?", opts: ["2300", "2330", "2411", "7420"], a: 2 },
      { cat: "ОС", q: "Какая проводка отражает увеличение стоимости ОС после модернизации?", opts: ["Дт 2411 – Кт 3210", "Дт 2330 – Кт 2411", "Дт 7420 – Кт 2330", "Дт 2391 – Кт 2330"], a: 1 },
      { cat: "Финансирование", q: "Какой проводкой отражается финансирование капитальных вложений (МЕМО 2)?", opts: ["Дт 6010 – Кт 1091", "Дт 6020 – Кт 1092", "Дт 6031 – Кт 1093", "Дт 6040 – Кт 1094"], a: 1 },
      { cat: "Финансирование", q: "Какая проводка соответствует финансированию по субсидиям (спец. 311)?", opts: ["Дт 6020 – Кт 1092", "Дт 6031 – Кт 1093", "Дт 6040 – Кт 1094", "Дт 6010 – Кт 1091"], a: 2 },
      { cat: "Льготы", q: "Какой годовой вычет по ИПН предусмотрен для инвалида 1–2 группы (срочно)?", opts: ["882 МРП/год", "5000 МРП/год", "30 МРП/мес", "Без вычета"], a: 1 },
      { cat: "Льготы", q: "Какой годовой вычет по ИПН у родителя/опекуна ребёнка-инвалида?", opts: ["882 МРП/год", "5000 МРП/год", "129 750 ₸", "0"], a: 0 },
      { cat: "Льготы", q: "Платит ли ООСМС (3%) пенсионер по возрасту?", opts: ["Да, 3%", "Нет, 0%", "1,5%", "Только при доходе свыше 50 МРП"], a: 1 },
      { cat: "Памятка", q: "Какой максимальный процент составляет аванс от оклада?", opts: ["30%", "50%", "70%", "100%"], a: 1 },
      { cat: "Памятка", q: "Сколько дней отпуска в месяц положено госслужащим при расчете компенсации?", opts: ["1,5 дня", "2 дня", "2,5 дня", "3 дня"], a: 2 },
      { cat: "4-20", q: "Что означает «+» при сверке формы 4-20?", opts: ["Недоплата", "Счет к оплате лишний или возврат не посажен", "План не утвержден", "Все верно"], a: 1 },
      { cat: "4-20", q: "Какой код отчета используется для возврата ОПВ, ОСМС, СО?", opts: ["5-56", "5-57", "2-38", "5-17"], a: 1 },
      { cat: "4-20", q: "Какая графа формы 4-20 отвечает за заявку 4-09?", opts: ["Графа 3", "Графа 6", "Графа 9", "Графа 12"], a: 1 },
      { cat: "Специфики", q: "Какая специфика соответствует приобретению зданий и сооружений?", opts: ["411", "412", "413", "414"], a: 1 },
      { cat: "Специфики", q: "Какая специфика обозначает командировку за рубеж?", opts: ["136", "161", "162", "169"], a: 2 },
      { cat: "МЕМО", q: "Какому мемориальному ордеру соответствует «Основные средства (2300)»?", opts: ["МЕМО 5", "МЕМО 6", "МЕМО 9", "МЕМО 13"], a: 2 },
      { cat: "МЕМО", q: "Какому мемориальному ордеру соответствует «Запасы (1300)»?", opts: ["МЕМО 10", "МЕМО 12", "МЕМО 13", "МЕМО 19"], a: 2 },
      { cat: "Баланс", q: "Какой документ в 1С КБП закрывает амортизацию при подготовке к балансу?", opts: ["Списание ОС", "Закрытие месяца", "Акт сверки", "Ведомость выплаты"], a: 1 }
    ]
  },
  3: {
    id: 3,
    title: "Уровень 3 · Сложный",
    shortDesc: "Пограничные случаи по льготам, базам расчёта, балансу и нестандартным операциям.",
    questions: [
      { cat: "Налоговая база", q: "По какой формуле рассчитывается облагаемый доход по ИПН у обычного сотрудника?", opts: ["ЗП × 10%", "(ЗП − ОПВ − ВОСМС − 30 МРП) × 10%", "(ЗП − ОПВ) × 10%", "(ЗП − СН) × 10%"], a: 1 },
      { cat: "Налоговая база", q: "Какая база используется для расчета СО (5%) в калькуляторе?", opts: ["ЗП", "ЗП − ОПВ", "ЗП − ОПВ − ВОСМС", "30 МРП"], a: 1 },
      { cat: "Налоговая база", q: "Какая база используется для расчета СН (6%) в калькуляторе?", opts: ["ЗП", "ЗП − ОПВ", "ЗП − ОПВ − ВОСМС", "ЗП − ВОСМС"], a: 2 },
      { cat: "Льготы", q: "У какой категории СО равно 0%, но при этом начисляется ОПВР 3,5%?", opts: ["Инвалид 1–2 гр. (бессрочно)", "Пенсионер по выслуге лет", "Пенсионер по возрасту", "Обычный сотрудник"], a: 1 },
      { cat: "Льготы", q: "У какой категории ВОСМС 0%, ООСМС 0%, СО 0%, но ОПВР 3,5%?", opts: ["Инвалид 1–2 гр. (бессрочно)", "Инвалид 3 гр. (срочно)", "Многодетная мать с медалью", "Родитель ребёнка-инвалида"], a: 1 },
      { cat: "Льготы", q: "Платит ли ОПВР (3,5%) пенсионер по возрасту?", opts: ["Да, 3,5%", "Нет, 0%", "1,5%", "Только по заявлению"], a: 1 },
      { cat: "Оборотная ведомость", q: "Что означает красный минус в Дт на счетах расчетов в оборотке?", opts: ["Недоплата", "Переплата", "Ошибка закрытия месяца", "Нулевой остаток"], a: 1 },
      { cat: "Оборотная ведомость", q: "Какое исключение действует для счетов до 3000 в оборотной ведомости?", opts: ["Красный в Дт — это недоплата", "Красный в Кт — это переплата", "Сальдо не переносится", "Счета не участвуют в 4-20"], a: 0 },
      { cat: "Вычеты", q: "Что происходит с неиспользованным остатком вычета по ИПН?", opts: ["Сгорает в конце месяца", "Переносится на следующий месяц и суммируется с новым", "Удерживается из СН", "Учитывается в 4-20"], a: 1 },
      { cat: "Выплаты", q: "Как облагается материальная помощь по памятке стажера?", opts: ["Только ИПН", "Только СН", "Всеми налогами, включая СН", "Не облагается"], a: 2 },
      { cat: "Выплаты", q: "Что удерживается с пособий (с 2026 года) по памятке стажера?", opts: ["ОПВ и ИПН", "Только СН", "ВОСМС и ООСМС", "Ничего"], a: 1 },
      { cat: "4-20", q: "Если счет к оплате виден только в 7-й графе формы 4-20, что нужно проверить?", opts: ["Следующий год", "Прошлый месяц 4-20", "Кассу ГУ", "Депозит 3%"], a: 1 },
      { cat: "4-20", q: "При какой сумме по заявке 4-09 действует порог в памятке 4-20?", opts: ["Свыше 100 МРП", "Свыше 500 МРП", "Свыше 1000 МРП", "Свыше 25 МРП"], a: 1 },
      { cat: "4-20", q: "Какой код отчета в К-2 / 1С используется для проверки через банк?", opts: ["5-15", "5-17", "2-38", "4-09"], a: 0 },
      { cat: "КСН", q: "Какая проводка отражает возврат временного размещения с КСН?", opts: ["Дт 1043 – Кт 3271", "Дт 3271 – Кт 1043", "Дт 1046 – Кт 3271", "Дт 3281 – Кт 1046"], a: 1 },
      { cat: "КСН", q: "Какой счет кредитуется при поступлении неналоговых платежей в бюджет на 1046?", opts: ["1292", "1293", "3271", "6050"], a: 1 },
      { cat: "ОС", q: "Какой счет дебетуется при списании ОС / ДА в типовой проводке?", opts: ["2300", "2391", "7420", "7110"], a: 2 },
      { cat: "ОС", q: "Какая проводка используется для начисления амортизации ОС / ДА при закрытии месяца?", opts: ["Дт 7420 – Кт 2300", "Дт 7110 / 2300 – Кт 2391", "Дт 2330 – Кт 2411", "Дт 3210 – Кт 1091"], a: 1 },
      { cat: "ТМЗ", q: "Какая альтернативная корреспонденция указана в справочнике для коммунальных услуг (151)?", opts: ["3210–7020", "7010–3241", "1315–3210", "6010–1091"], a: 0 },
      { cat: "ТМЗ", q: "Какой счет дебетуется при списании медикаментов по примечанию в справочнике?", opts: ["7010", "7060", "7080", "7140"], a: 1 },
      { cat: "Специфики", q: "Какая специфика обозначает возврат целевых трансфертов?", opts: ["311", "322", "331", "338"], a: 3 },
      { cat: "Специфики", q: "Какая специфика соответствует материально-техническому оснащению?", opts: ["413", "414", "418", "419"], a: 2 },
      { cat: "Специфики", q: "Какая специфика отвечает за строительство объектов и реконструкцию?", opts: ["419", "421", "431", "167"], a: 2 },
      { cat: "Специфики", q: "Какая специфика означает особые затраты?", opts: ["163", "167", "169", "136"], a: 1 },
      { cat: "МЕМО", q: "Какой мемориальный ордер соответствует «Управление активом (6210–6220)»?", opts: ["МЕМО 15", "МЕМО 16", "МЕМО 17", "МЕМО 18"], a: 2 },
      { cat: "МЕМО", q: "Какой мемориальный ордер соответствует «Операц. расход (7000–7200)»?", opts: ["МЕМО 16", "МЕМО 18", "МЕМО 19", "МЕМО 20"], a: 2 },
      { cat: "ДДС", q: "Какой счет/проводка указана для статьи ДДС «КСН МСУ»?", opts: ["1043–3271", "1044–6083", "6020–1092", "6040–1094"], a: 1 },
      { cat: "ДДС", q: "Какой счет/проводка указана для статьи ДДС «Долгосрочные активы»?", opts: ["3210", "3210–1092", "1261", "3121 / 3122 / 3123"], a: 1 },
      { cat: "Акт сверки", q: "В каком случае акт сверки взаиморасчетов закрыт для редактирования?", opts: ["При создании", "При статусе «Сверка согласована»", "При нажатии «Заполнить»", "После выгрузки в PDF"], a: 1 },
      { cat: "Финансирование", q: "Какая проводка отражает финансирование трансфертов (спец. 322)?", opts: ["Дт 6010 – Кт 1091", "Дт 6020 – Кт 1092", "Дт 6031 – Кт 1093", "Дт 6040 – Кт 1094"], a: 2 }
    ]
  }
};

const LEVEL_STORAGE_KEY = "kbp_quiz_progress_v1";
let selectedLevel = 1;
let currentLevel = 1;
let quizIndex = 0;
let quizScore = 0;
let currentFio = "";
let isQuizActive = false;

function setQuizLock(active) {
  isQuizActive = active;
  document.body.classList.toggle("quiz-locked", active);

  const searchInput = document.getElementById("globalSearch");
  if (searchInput) {
    searchInput.disabled = active;
    if (active) {
      searchInput.value = "";
      document.getElementById("searchResults")?.classList.add("hidden");
    }
  }
}

function getProgressMap() {
  try {
    return JSON.parse(localStorage.getItem(LEVEL_STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function getFioProgress(fio) {
  const key = (fio || "").trim().toLowerCase() || "__default__";
  const map = getProgressMap();
  return map[key] || { maxPassedLevel: 0, bestScores: {} };
}

function saveFioProgress(fio, level, score) {
  const key = (fio || "").trim().toLowerCase() || "__default__";
  const map = getProgressMap();
  const prev = map[key] || { maxPassedLevel: 0, bestScores: {} };
  const bestScores = { ...prev.bestScores };
  bestScores[level] = Math.max(bestScores[level] || 0, score);

  let maxPassedLevel = prev.maxPassedLevel || 0;
  if (score === 30 && level === maxPassedLevel + 1) {
    maxPassedLevel = level;
  }

  map[key] = { maxPassedLevel, bestScores };
  localStorage.setItem(LEVEL_STORAGE_KEY, JSON.stringify(map));
}

function isLevelUnlocked(level, fio) {
  if (level === 1) return true;
  const prog = getFioProgress(fio);
  return prog.maxPassedLevel >= level - 1;
}

function selectQuizLevel(level) {
  const fio = document.getElementById("studentFio")?.value.trim() || "";
  if (!isLevelUnlocked(level, fio)) {
    alert(`Уровень ${level} закрыт. Сначала сдай Уровень ${level - 1} на 30/30.`);
    return;
  }
  selectedLevel = level;
  renderLevelCards();
}

function renderLevelCards() {
  const grid = document.getElementById("quizLevelsGrid");
  if (!grid) return;

  const fio = document.getElementById("studentFio")?.value.trim() || "";
  const prog = getFioProgress(fio);

  if (!isLevelUnlocked(selectedLevel, fio)) {
    selectedLevel = 1;
  }

  grid.innerHTML = [1, 2, 3].map((lvl) => {
    const info = QUIZ_LEVELS[lvl];
    const unlocked = isLevelUnlocked(lvl, fio);
    const best = prog.bestScores?.[lvl] ?? 0;
    const passed = best === 30;
    const isSelected = selectedLevel === lvl;

    const statusLabel = passed
      ? "Пройден: 30/30 ✓"
      : unlocked
        ? `Открыт · Лучший: ${best}/30`
        : `Закрыт (нужно 30/30 на ур. ${lvl - 1})`;

    return `
      <div class="card level-card ${isSelected ? "selected" : ""} ${!unlocked ? "locked" : ""} ${passed ? "passed" : ""}"
           onclick="selectQuizLevel(${lvl})" style="cursor:pointer;">
        <div class="card-tag">Этап ${lvl} из 3</div>
        <h3>${info.title}</h3>
        <p class="muted mt-8">${info.shortDesc}</p>
        <span class="level-badge">${statusLabel}</span>
      </div>
    `;
  }).join("");

  const hint = document.getElementById("selectedLevelHint");
  if (hint) {
    hint.textContent = `Выбран: ${QUIZ_LEVELS[selectedLevel].title}`;
  }
}

function startQuiz(levelOverride = null) {
  const inputFio = document.getElementById("studentFio").value.trim();
  if (!inputFio) {
    alert("Пожалуйста, введи ФИО перед началом теста!");
    return;
  }
  const targetLevel = levelOverride || selectedLevel;
  if (!isLevelUnlocked(targetLevel, inputFio)) {
    alert(`Уровень ${targetLevel} ещё закрыт. Нужно пройти Уровень ${targetLevel - 1} на 30/30.`);
    return;
  }

  currentFio = inputFio;
  currentLevel = targetLevel;
  selectedLevel = targetLevel;
  quizIndex = 0;
  quizScore = 0;

  document.getElementById("quizStartCard").classList.add("hidden");
  document.getElementById("quizResultCard").classList.add("hidden");
  document.getElementById("quizBody").classList.remove("hidden");
  setQuizLock(true);
  renderQuestion();
}

function retryCurrentLevel() {
  startQuiz(currentLevel);
}

function exitQuizToLevels() {
  setQuizLock(false);
  document.getElementById("quizBody").classList.add("hidden");
  document.getElementById("quizResultCard").classList.add("hidden");
  document.getElementById("quizStartCard").classList.remove("hidden");
  renderLevelCards();
}

function goToNextLevel() {
  const next = currentLevel + 1;
  if (QUIZ_LEVELS[next]) {
    startQuiz(next);
  }
}

function renderQuestion() {
  const levelData = QUIZ_LEVELS[currentLevel];
  const q = levelData.questions[quizIndex];

  document.getElementById("quizLevelBadge").textContent = levelData.title;
  document.getElementById("quizCounter").textContent = `Вопрос ${quizIndex + 1} из ${levelData.questions.length}`;
  document.getElementById("quizLiveScore").textContent = `Верно: ${quizScore}`;
  document.getElementById("quizProgressFill").style.width = `${(quizIndex / levelData.questions.length) * 100}%`;
  document.getElementById("quizCategory").textContent = q.cat;
  document.getElementById("quizQuestion").textContent = q.q;
  document.getElementById("quizFeedback").classList.add("hidden");
  document.getElementById("quizNextBtn").classList.add("hidden");

  const optsDiv = document.getElementById("quizOptions");
  optsDiv.innerHTML = q.opts.map(
    (opt, idx) => `<button type="button" class="quiz-opt" onclick="selectAnswer(${idx})">${opt}</button>`
  ).join("");
}

function selectAnswer(idx) {
  const q = QUIZ_LEVELS[currentLevel].questions[quizIndex];
  const buttons = document.querySelectorAll(".quiz-opt");
  buttons.forEach((b) => (b.disabled = true));

  const fb = document.getElementById("quizFeedback");
  if (idx === q.a) {
    quizScore++;
    buttons[idx].classList.add("correct");
    fb.textContent = "Верно! Отличная работа.";
  } else {
    buttons[idx].classList.add("wrong");
    buttons[q.a].classList.add("correct");
    fb.textContent = `Неверно. Правильный ответ: ${q.opts[q.a]}`;
  }
  fb.classList.remove("hidden");
  document.getElementById("quizLiveScore").textContent = `Верно: ${quizScore}`;
  document.getElementById("quizNextBtn").classList.remove("hidden");
  document.getElementById("quizNextBtn").textContent =
    quizIndex === QUIZ_LEVELS[currentLevel].questions.length - 1 ? "Завершить уровень" : "Следующий вопрос →";
}

async function nextQuestion() {
  const questions = QUIZ_LEVELS[currentLevel].questions;
  if (quizIndex < questions.length - 1) {
    quizIndex++;
    renderQuestion();
    return;
  }

  document.getElementById("quizBody").classList.add("hidden");
  setQuizLock(false);
  document.getElementById("quizResultCard").classList.remove("hidden");

  const total = questions.length;
  const percent = Math.round((quizScore / total) * 100);
  const passedExact = quizScore === total;
  const grade = passedExact ? "ЗАЧЁТ (30/30)" : "НЕ ЗАЧЁТ";

  saveFioProgress(currentFio, currentLevel, quizScore);

  document.getElementById("resultTitle").textContent = `${QUIZ_LEVELS[currentLevel].title} — завершён`;
  document.getElementById("resultSubtitle").textContent = `Стажер: ${currentFio}`;
  document.getElementById("resScore").textContent = `${quizScore}/${total}`;
  document.getElementById("resPercent").textContent = `${percent}%`;
  document.getElementById("resGrade").textContent = grade;

  const unlockMsg = document.getElementById("unlockStatusMsg");
  const nextBtn = document.getElementById("nextLevelBtn");

  if (passedExact && currentLevel < 3) {
    unlockMsg.textContent = `Отлично! Уровень ${currentLevel + 1} разблокирован.`;
    nextBtn.textContent = `Перейти на Уровень ${currentLevel + 1} →`;
    nextBtn.classList.remove("hidden");
  } else if (passedExact && currentLevel === 3) {
    unlockMsg.textContent = "Поздравляем! Все 3 уровня (90/90) пройдены на максимум.";
    nextBtn.classList.add("hidden");
  } else {
    unlockMsg.textContent = `Для перехода на следующий уровень нужно набрать строго ${total}/${total}. Не хватило: ${total - quizScore}.`;
    nextBtn.classList.add("hidden");
  }

  const saveMsg = document.getElementById("firebaseSaveMsg");
  saveMsg.textContent = "Сохранение в Firebase...";

  if (window.saveQuizResultToFirebase) {
    const res = await window.saveQuizResultToFirebase({
      fio: currentFio,
      level: currentLevel,
      levelTitle: QUIZ_LEVELS[currentLevel].title,
      passedExact,
      score: quizScore,
      total,
      percent,
      grade: passedExact ? "5" : percent >= 70 ? "4" : percent >= 50 ? "3" : "2",
      dateClient: new Date().toLocaleString("ru-RU")
    });
    saveMsg.textContent = res.saved
      ? "Результат успешно сохранен в Firebase Firestore!"
      : `Локальный режим (не сохранено в облако): ${res.reason}`;
  }
}

// --- Навигация ---
function switchTab(tabId) {
  if (isQuizActive && tabId !== "quiz") {
    alert("Сначала заверши тест или нажми «← К уровням», чтобы перейти в другие разделы.");
    return;
  }
  document.querySelectorAll(".tab-panel").forEach((el) => el.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach((el) => el.classList.remove("active"));
  document.getElementById(`tab-${tabId}`)?.classList.add("active");
  document.querySelector(`.nav-btn[data-tab="${tabId}"]`)?.classList.add("active");
  document.getElementById("searchResults").classList.add("hidden");
}

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

// --- Рендер таблиц ---
function renderPostings(filterCat = "all") {
  const tbody = document.getElementById("postingsTableBody");
  const rows = filterCat === "all" ? POSTINGS : POSTINGS.filter((p) => p.cat === filterCat);
  tbody.innerHTML = rows.map((p) => `
    <tr>
      <td>${p.cat}</td>
      <td><b>${p.name}</b></td>
      <td>${p.spec}</td>
      <td><span class="code-badge">${p.dt}</span></td>
      <td><span class="code-badge">${p.kt}</span></td>
      <td class="muted">${p.note}</td>
    </tr>`).join("");
}

document.querySelectorAll("#postingFilters .pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    document.querySelectorAll("#postingFilters .pill").forEach((x) => x.classList.remove("active"));
    pill.classList.add("active");
    renderPostings(pill.dataset.cat);
  });
});

function renderStaticData() {
  document.getElementById("taxesTableBody").innerHTML = TAX_CATEGORIES.map(
    (r) => `<tr>${r.map((c, i) => (i === 0 ? `<td><b>${c}</b></td>` : `<td>${c}</td>`)).join("")}</tr>`
  ).join("");

  document.getElementById("specificsGrid").innerHTML = SPECIFICS.map(
    ([code, desc]) => `<div class="card"><div class="card-tag">Специфика ${code}</div><h3>${desc}</h3></div>`
  ).join("");

  document.getElementById("memoGrid").innerHTML = MEMOS.map(
    (m) => `<div class="memo-item">${m}</div>`
  ).join("");

  document.getElementById("ddsTableBody").innerHTML = DDS_ROWS.map(
    ([a, b, c]) => `<tr><td><b>${a}</b></td><td>${b}</td><td><span class="code-badge">${c}</span></td></tr>`
  ).join("");
}

// --- Живой поиск ---
document.getElementById("globalSearch").addEventListener("input", (e) => {
  if (isQuizActive) return;
  const q = e.target.value.trim().toLowerCase();
  const box = document.getElementById("searchResults");
  if (!q) {
    box.classList.add("hidden");
    return;
  }
  const hits = [];
  POSTINGS.forEach((p) => {
    if (`${p.name} ${p.spec} ${p.dt} ${p.kt} ${p.cat}`.toLowerCase().includes(q)) {
      hits.push(`<div><b>Проводка:</b> ${p.name} — <span class="code-badge">Дт ${p.dt} / Кт ${p.kt}</span> (спец. ${p.spec})</div>`);
    }
  });
  SPECIFICS.forEach(([code, desc]) => {
    if (`${code} ${desc}`.toLowerCase().includes(q)) {
      hits.push(`<div><b>Специфика ${code}:</b> ${desc}</div>`);
    }
  });
  box.innerHTML = hits.length
    ? hits.slice(0, 12).map((h) => `<div class="search-hit">${h}</div>`).join("")
    : `<div class="muted">Ничего не найдено по запросу «${q}».</div>`;
  box.classList.remove("hidden");
});

// --- Калькулятор ЗП ---
function calculatePayroll() {
  const cfg = RATES_BY_YEAR[activeRateYear] || RATES_BY_YEAR["2026"];
  const mrpMode = document.getElementById("calcMrpMode")?.value || "main";
  const activeMrp = getActiveMrp(mrpMode);
  const deduction30 = 30 * activeMrp;

  const salary = Math.max(0, Number(document.getElementById("calcSalary").value) || 0);
  const cat = document.getElementById("calcCategory").value;
  const useUnion = document.getElementById("calcUnion").checked;
  const useAmanat = document.getElementById("calcAmanat").checked;

  const noOPV = ["inv12_b", "inv3_b", "pension_age", "pension_serv", "student", "multi_mother"].includes(cat);
  const noVOSMS = ["inv12_s", "inv3_s", "inv12_b", "inv3_b", "pension_age", "pension_serv", "student", "multi_mother"].includes(cat);
  const noSO = ["inv12_s", "inv3_s", "inv12_b", "inv3_b", "pension_age"].includes(cat);
  const noOOSMS = ["inv12_s", "inv3_s", "inv12_b", "inv3_b", "pension_age", "pension_serv", "student", "multi_mother"].includes(cat);
  const noOPVR = ["inv12_b", "inv3_b", "pension_age", "pension_serv", "student", "multi_mother"].includes(cat);
  const ipnExempt = ["parent_inv", "inv12_s", "inv3_s", "inv12_b", "inv3_b"].includes(cat);

  const opv = noOPV ? 0 : salary * 0.1;
  const vosms = noVOSMS ? 0 : salary * 0.02;
  const ipnBase = Math.max(0, salary - opv - vosms - deduction30);
  const ipn = ipnExempt ? 0 : ipnBase * 0.1;
  const union = useUnion ? salary * 0.01 : 0;
  const amanat = useAmanat ? activeMrp * 0.1 : 0;

  const net = Math.max(0, salary - opv - vosms - ipn - union - amanat);

  const rawSo = noSO ? 0 : Math.max(0, salary - opv) * 0.05;
  const so = rawSo === 0 ? 0 : Math.min(cfg.soMax, Math.max(cfg.soMin, rawSo));

  const sn = Math.max(0, salary - opv - vosms) * 0.06;
  const oosms = noOOSMS ? 0 : salary * 0.03;

  const rawOpvr = noOPVR ? 0 : salary * cfg.opvrRate;
  const opvr = rawOpvr === 0 ? 0 : Math.min(cfg.opvrMax, Math.max(cfg.opvrMin, rawOpvr));

  const fmt = (n) => n.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₸";
  const opvrPct = (cfg.opvrRate * 100).toFixed(1).replace(".", ",");

  document.getElementById("calcOutput").innerHTML = `
    <h3>Результат расчета (${cfg.label})</h3>
    <ul class="clean-list mt-16">
      <li><b>На руки (к выплате):</b> <span class="code-badge">${fmt(net)}</span></li>
      <li>ОПВ (10%): ${fmt(opv)}</li>
      <li>ВОСМС (2%): ${fmt(vosms)}</li>
      <li>ИПН (10%, вычет 30 МРП = ${fmt(deduction30)}): ${fmt(ipn)} ${ipnExempt ? "(льгота по году)" : ""}</li>
      ${useUnion ? `<li>Профсоюз (1%): ${fmt(union)}</li>` : ""}
      ${useAmanat ? `<li>Аманат (10% от ${fmt(activeMrp)}): ${fmt(amanat)}</li>` : ""}
    </ul>
    <h3 class="mt-16">Налоги и отчисления работодателя</h3>
    <ul class="clean-list mt-16">
      <li>СН (6%): ${fmt(sn)}</li>
      <li>СО (5%, лимит ${fmt(cfg.soMin)}–${fmt(cfg.soMax)}): ${fmt(so)}</li>
      <li>ООСМС (3%): ${fmt(oosms)}</li>
      <li>ОПВР (${opvrPct}%, лимит ${fmt(cfg.opvrMin)}–${fmt(cfg.opvrMax)}): ${fmt(opvr)}</li>
    </ul>`;
}

// --- Переключатель ставок 2026 / 2027 ---
function applyRatesUI() {
  const cfg = RATES_BY_YEAR[activeRateYear] || RATES_BY_YEAR["2026"];
  MRP = cfg.mrpMain;
  MRP_SPECIAL = cfg.mrpSpecial;
  DEDUCTION_30MRP = 30 * MRP;

  const fmt = (n) => n.toLocaleString("ru-RU") + " ₸";
  const btn = document.getElementById("yearToggleBtn");
  if (btn) {
    btn.textContent = activeRateYear === "2026" ? "Показать 2027 ⇄" : "Показать 2026 ⇄";
  }

  const chipMrp = document.getElementById("chipMrp");
  const chipMzp = document.getElementById("chipMzp");
  const chipBdo = document.getElementById("chipBdo");
  const chipDed30 = document.getElementById("chipDed30");

  if (chipMrp) {
    chipMrp.textContent = activeRateYear === "2027"
      ? `МРП (2027): ${fmt(cfg.mrpMain)} / спец. ${fmt(cfg.mrpSpecial)}`
      : `МРП (2026): ${fmt(cfg.mrpMain)}`;
  }
  if (chipMzp) chipMzp.textContent = `МЗП (${cfg.label}): ${fmt(cfg.mzp)}`;
  if (chipBdo) chipBdo.textContent = `БДО (${cfg.label}): ${fmt(cfg.bdo)}`;
  if (chipDed30) chipDed30.textContent = `30 МРП (${cfg.label}): ${fmt(DEDUCTION_30MRP)}`;

  const memBdo = document.getElementById("memBdo");
  const memMzp = document.getElementById("memMzp");
  const memMrp = document.getElementById("memMrp");
  const memOpvr = document.getElementById("memOpvr");
  const memLimits = document.getElementById("memLimits");

  if (memBdo) memBdo.textContent = `${fmt(cfg.bdo)} (${cfg.label})`;
  if (memMzp) memMzp.textContent = `${fmt(cfg.mzp)} (${cfg.label})`;
  if (memMrp) {
    memMrp.textContent = activeRateYear === "2027"
      ? `основной ${fmt(cfg.mrpMain)}, спец. для соцвыплат ${fmt(cfg.mrpSpecial)} (30 МРП = ${fmt(DEDUCTION_30MRP)})`
      : `${fmt(cfg.mrpMain)} (2026, вычет 30 МРП = ${fmt(DEDUCTION_30MRP)})`;
  }
  if (memOpvr) {
    const opvrPct = (cfg.opvrRate * 100).toFixed(1).replace(".", ",");
    memOpvr.textContent = `${opvrPct}% (${fmt(cfg.opvrMin)}–${fmt(cfg.opvrMax)}/мес)`;
  }
  if (memLimits) {
    memLimits.textContent = `НДС порог ${fmt(cfg.vatThreshold)}, упрощёнка лимит ${fmt(cfg.simplifiedLimit)}, единый платёж ${cfg.unifiedPay}, СО ${fmt(cfg.soMin)}–${fmt(cfg.soMax)}`;
  }

  calculatePayroll();
}

function toggleRateYear() {
  activeRateYear = activeRateYear === "2026" ? "2027" : "2026";
  localStorage.setItem("kbp_rate_year", activeRateYear);
  applyRatesUI();
}

// --- Разделы: Поступление ОС и Поступление ТМЗ ---
const OS_RECEIPT_DATA = {
  steps: [
    "<b>Поступление ОС и НМА:</b> Основные средства и нематериальные активы → Поступление от контрагента → Создать. Выбери операцию (Поступление от контрагента, Безвозмездное поступление, Поступление по результатам инвентаризации, Поступление объектов строительства, Ответственное хранение).",
    "<b>Шапка документа:</b> заполни организацию, подразделение, контрагента, договор контрагента, источник финансирования, специфику и МОЛ.",
    "<b>Карточка актива:</b> на вкладке «Основные средства» создай актив, заполни сведения для инвентарной карточки, ЕССО, адресную информацию и транспортные средства (при наличии), затем запиши и закрой.",
    "<b>Подбор и параметры:</b> через «Подбор» перенеси актив двойным кликом, укажи вид ОС, первоначальную стоимость, МОЛ, галочку принятия к учёту, амортизацию, СПИ и коэффициент.",
    "<b>Перемещение ОС:</b> Основные средства и нематериальные активы → Перемещение ОС → заполни шапку (подразделение/МОЛ сдатчика и получателя), подбором выбери актив, заполни вкладки «Инвентаризационная комиссия» и «Состав комиссии».",
    "<b>Корректировка параметров учёта ОС:</b> Основные средства и нематериальные активы → Корректировка параметров учета ОС → заполни шапку, подбором выбери актив, измени нужное значение и заполни комиссии.",
    "<b>Списание ОС:</b> Основные средства и нематериальные активы → Списание ОС → выбери вид операции (Списание, Списание недостачи, Безвозмездная передача, Перевод в ТМЗ и др.), укажи организацию, подразделение, МОЛ и ОС, затем проведи и закрой (амортизация рассчитывается автоматически)."
  ],
  postings: POSTINGS.filter((p) => p.cat === "ОС и ДА")
};

const TMZ_RECEIPT_DATA = {
  steps: [
    "<b>Поступление ТМЗ:</b> Склад → Поступление от контрагента → Создать. Выбери вид операции (Поступление от контрагента, Безвозмездное поступление, Поступление по результатам инвентаризации, Поступление объектов строительства, Ответственное хранение).",
    "<b>Заполнение документа:</b> укажи дату поступления, источник финансирования, ФКР (бюджет), специфику материала, МОЛ, организацию, контрагента и номер договора, добавь материал на вкладке «ТМЗ» и нажми «Провести и закрыть».",
    "<b>Перемещение ТМЗ:</b> Склад → Перемещение ТМЗ → Создать → выбери вид перемещения (Внутреннее перемещение или Перемещение ТМЗ на ответственном хранении), укажи организацию, подразделение, МОЛ отправителя/получателя и номенклатуру, проведи и закрой.",
    "<b>Выбытие ТМЗ:</b> Склад → Выбытие ТМЗ → Создать → выбери тип документа (Списание или Безвозмездная передача), укажи организацию, подразделение, МОЛ и материал для списания, проведи и закрой.",
    "<b>Сверка с контрагентом:</b> Банк и касса → Акт сверки взаиморасчетов — можно заполнить вручную или кнопкой «Заполнить» (по одному или всем договорам), указать представителей на вкладке «Дополнительно», сформировать печать; при «Сверка согласована» документ закрыт для редактирования."
  ],
  postings: POSTINGS.filter((p) => p.cat === "ТМЗ и поступления")
};

function renderReceiptSections() {
  const osSteps = document.getElementById("osStepsList");
  const osBody = document.getElementById("osPostingsBody");
  if (osSteps) {
    osSteps.innerHTML = OS_RECEIPT_DATA.steps.map((s) => `<li>${s}</li>`).join("");
  }
  if (osBody) {
    osBody.innerHTML = OS_RECEIPT_DATA.postings.map(
      (p) => `<tr><td><b>${p.name}</b></td><td>${p.spec}</td><td><span class="code-badge">${p.dt}</span></td><td><span class="code-badge">${p.kt}</span></td></tr>`
    ).join("");
  }

  const tmzSteps = document.getElementById("tmzStepsList");
  const tmzBody = document.getElementById("tmzPostingsBody");
  if (tmzSteps) {
    tmzSteps.innerHTML = TMZ_RECEIPT_DATA.steps.map((s) => `<li>${s}</li>`).join("");
  }
  if (tmzBody) {
    tmzBody.innerHTML = TMZ_RECEIPT_DATA.postings.map(
      (p) => `<tr><td><b>${p.name}</b></td><td>${p.spec}</td><td><span class="code-badge">${p.dt}</span></td><td><span class="code-badge">${p.kt}</span></td></tr>`
    ).join("");
  }
}

renderReceiptSections();

const OS_DOWNLOAD_DOCS = [
  { title: "Инструкция КБП ОС и НМА", file: "docs/instrukciya-kbp-os-nma.docx" },
  { title: "Перемещение ОС", file: "docs/peremeshchenie-os.docx" },
  { title: "Корректировка параметров учета ОС", file: "docs/korrektirovka-os.docx" },
  { title: "Списание ОС", file: "docs/spisanie-os.docx" }
];

const TMZ_DOWNLOAD_DOCS = [
  { title: "Поступление ТМЗ (Склад)", file: "docs/instrukciya-sklad-postuplenie.docx" },
  { title: "Перемещение ТМЗ", file: "docs/peremeshchenie-tmz.docx" },
  { title: "Выбытие ТМЗ", file: "docs/vybytie-tmz.docx" },
  { title: "Акт сверки взаиморасчетов", file: "docs/akt-sverki.docx" }
];

function renderReceiptDownloads() {
  const osWrap = document.getElementById("osDocsDownloads");
  if (osWrap) {
    osWrap.innerHTML = OS_DOWNLOAD_DOCS.map(
      (d) => `<a class="btn-xs" href="${d.file}" download>⬇ ${d.title} (.docx)</a>`
    ).join("");
  }

  const tmzWrap = document.getElementById("tmzDocsDownloads");
  if (tmzWrap) {
    tmzWrap.innerHTML = TMZ_DOWNLOAD_DOCS.map(
      (d) => `<a class="btn-xs" href="${d.file}" download>⬇ ${d.title} (.docx)</a>`
    ).join("");
  }
}

renderReceiptDownloads();

function applyTheme(theme) {
  const isLight = theme === "light";
  document.body.classList.toggle("light-theme", isLight);
  const btn = document.getElementById("themeToggle");
  if (btn) {
    btn.textContent = isLight ? "Тёмная тема" : "Светлая тема";
  }
}

function toggleTheme() {
  const next = document.body.classList.contains("light-theme") ? "dark" : "light";
  localStorage.setItem("kbp_theme", next);
  applyTheme(next);
}

applyTheme(localStorage.getItem("kbp_theme") || "dark");

// Старт
renderPostings();
renderStaticData();
renderLevelCards();
applyRatesUI();

const LEGAL_DOCS = [
  {
    title: "Приказ № 170",
    desc: "Об утверждении Плана счетов бухгалтерского учета государственных учреждений.",
    url: "https://adilet.zan.kz/rus/docs/G25E0000170",
    query: "Приказ № 170 Об утверждении Плана счетов бухгалтерского учета государственных учреждений"
  },
  {
    title: "Приказ № 393",
    desc: "Об утверждении Правил ведения бухгалтерского учета в государственных учреждениях.",
    url: "https://adilet.zan.kz/rus/docs/G25E0000223",
    query: "Приказ № 393 Об утверждении Правил ведения бухгалтерского учета в государственных учреждениях"
  },
  {
    title: "Приказ № 1193",
    desc: "О системе оплаты труда гражданских служащих, работников организаций за счет госбюджета и казенных предприятий.",
    url: "https://adilet.zan.kz/rus/docs/P1500001193",
    query: "Постановление 1193 О системе оплаты труда гражданских служащих"
  }
];

function copyDocQuery(text, btn) {
  const done = () => {
    const old = btn.textContent;
    btn.textContent = "Скопировано ✓";
    setTimeout(() => (btn.textContent = old), 1500);
  };

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done).catch(() => {});
  } else {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } finally { ta.remove(); }
  }
}

function renderLegalDocs() {
  const el = document.getElementById("legalDocsList");
  if (!el) return;
  el.innerHTML = LEGAL_DOCS.map((d, i) => `
      <li class="doc-item">
        <div><b>${d.title}</b> — ${d.desc}</div>
        <div class="doc-actions">
          <a class="btn-xs" href="${d.url}" target="_blank" rel="noopener noreferrer">Открыть документ ↗</a>
          <button type="button" class="btn-xs" data-doc-idx="${i}">Скопировать запрос</button>
        </div>
      </li>`).join("");

  el.querySelectorAll("[data-doc-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const doc = LEGAL_DOCS[Number(btn.dataset.docIdx)];
      if (doc) copyDocQuery(doc.query, btn);
    });
  });
}

renderLegalDocs();

const VIDEOS = [
  // --- Возвраты ---
  { cat: "Возвраты", title: "Возврат ВОСМС", desc: "Оформление возврата ВОСМС в 1С КБП.", src: "возврат ВОСМС.mp4", embedUrl: "" },
  { cat: "Возвраты", title: "Возврат ИПН", desc: "Оформление возврата ИПН.", src: "возврат ИПН.mp4", embedUrl: "" },
  { cat: "Возвраты", title: "Возврат ООСМС", desc: "Оформление возврата ООСМС.", src: "возврат ООСМС.mp4", embedUrl: "" },
  { cat: "Возвраты", title: "Возврат ОПВ", desc: "Оформление возврата ОПВ.", src: "возврат ОПВ.mp4", embedUrl: "" },
  { cat: "Возвраты", title: "Возврат перечисления соц. отчисления", desc: "Возврат перечисленных социальных отчислений.", src: "возврат перечисление соц отчисление.mp4", embedUrl: "" },
  { cat: "Возвраты", title: "Возврат по ЗП (КБП ИИ)", desc: "Возврат по заработной плате в КБП ИИ.", src: "возврат по зп Кбп ИИ.mp4", embedUrl: "" },
  { cat: "Возвраты", title: "Возврат по прочим удержаниям", desc: "Возврат прочих удержаний из ЗП.", src: "Возврат по прочим удержаниям.mp4", embedUrl: "" },
  { cat: "Возвраты", title: "Возврат СН", desc: "Оформление возврата социального налога.", src: "возврат СН.mp4", embedUrl: "" },
  { cat: "Возвраты", title: "Возврат Эмиссия", desc: "Возврат по эмиссии.", src: "возврат Эмиссия.mp4", embedUrl: "" },

  // --- Перечисления и ведомости ---
  { cat: "Перечисления и ведомости", title: "Ведомость выплаты ЗП", desc: "Формирование ведомости на выплату ЗП.", src: "", embedUrl: "https://www.youtube.com/embed/iEZEzZFBBJE?si=8J6VBUoZZWxxSpy3" },
  { cat: "Перечисления и ведомости", title: "Ведомость выплаты ОПВ", desc: "Формирование ведомости выплаты ОПВ.", src: "", embedUrl: "https://www.youtube.com/embed/0ssBYZQXvls?si=dH0iD7IV1EDbjccb" },
  { cat: "Перечисления и ведомости", title: "Перечисления ВОСМС", desc: "Перечисление ВОСМС.", src: "", embedUrl: "https://www.youtube.com/embed/QIR5u98hEjs?si=0d9XqKNJ9e-gd8BI" },
  { cat: "Перечисления и ведомости", title: "Перечисления ИПН (КБП)", desc: "Перечисление ИПН в КБП.", src: "", embedUrl: "https://www.youtube.com/embed/3-vVbQsUIjQ?si=YeL8NdNN-CZgADUt" },
  { cat: "Перечисления и ведомости", title: "Перечисления ОПВР", desc: "Перечисление ОПВР.", src: "", embedUrl: "https://www.youtube.com/embed/2KW0qiorkUM?si=DY9j6LkpnGCFIa-R" },
  { cat: "Перечисления и ведомости", title: "Перечисления ОСМС", desc: "Перечисление ОСМС.", src: "", embedUrl: "https://www.youtube.com/embed/vvFVWEhULNE?si=2AyIcOXGMR_IhMWp" },
  { cat: "Перечисления и ведомости", title: "Перечисления прочие платежи", desc: "Прочие перечисления.", src: "", embedUrl: "https://www.youtube.com/embed/Bq9RpFQeWn4?si=R5iDeZdBBpNDRuEf" },
  { cat: "Перечисления и ведомости", title: "Перечисления СО", desc: "Перечисление социальных отчислений.", src: "", embedUrl: "https://www.youtube.com/embed/RGBS_SeS-50?si=_9qypJXGdRXe3MVq" },
  { cat: "Перечисления и ведомости", title: "Перечисления Эмиссия (КБП)", desc: "Перечисление эмиссии в КБП.", src: "", embedUrl: "https://www.youtube.com/embed/F0lu4Vi9GUI?si=zdEjfXSTuahu9XLn" },
  { cat: "Перечисления и ведомости", title: "СН перечисления", desc: "Перечисление социального налога.", src: "", embedUrl: "https://www.youtube.com/embed/c3bNrfOf2m0?si=b9_R5US7WQJIVnh8" },

  // --- Кадры и ЗП ---
  { cat: "Кадры и ЗП", title: "Прием на работу", desc: "Оформление приема сотрудника.", src: "Прием на работу.mp4", embedUrl: "" },
  { cat: "Кадры и ЗП", title: "Кадровое перемещение (КБП)", desc: "Перевод и изменение условий.", src: "", embedUrl: "https://www.youtube.com/embed/HMmh4AJAKUU?si=9cLOjWBkYbuo327-" },
  { cat: "Кадры и ЗП", title: "Табель", desc: "Заполнение и проверка табеля.", src: "Табель.mp4", embedUrl: "" },
  { cat: "Кадры и ЗП", title: "Регистрация неявок сотрудников", desc: "Отражение неявок в учете.", src: "", embedUrl: "https://www.youtube.com/embed/Upmq_AZPqvQ?si=5lvTB9q-Z00Uv4Yx" },
  { cat: "Кадры и ЗП", title: "Регистрация разовых начислений — Премия", desc: "Начисление премий и разовых выплат.", src: "", embedUrl: "https://www.youtube.com/embed/PdePtLwAito?si=taEtWCOlcK1YnXc8" },
  { cat: "Кадры и ЗП", title: "Больничный лист", desc: "Начисление и проведение больничного листа.", src: "Больничный лист.mp4", embedUrl: "" },
  { cat: "Кадры и ЗП", title: "Отпуск", desc: "Оформление отпуска.", src: "", embedUrl: "https://www.youtube.com/embed/QN7cNOomaMw?si=PzUPC9zNXRSyagIN" },
  { cat: "Кадры и ЗП", title: "Отзыв из отпуска", desc: "Оформление отзыва из отпуска.", src: "", embedUrl: "https://www.youtube.com/embed/aw7rtxsBHek?si=BeQ1_edI8wksV4yl" },
  { cat: "Кадры и ЗП", title: "Замещение", desc: "Временное замещение.", src: "", embedUrl: "https://www.youtube.com/embed/ioi_b9iVIXU?si=uRaAE5ADM1LVI5c-" },
  { cat: "Кадры и ЗП", title: "Увольнения, компенсация отпуска при увольнении", desc: "Расчет при увольнении и компенсация отпуска.", src: "Увольнения, компенсация отпуска при увольнении.mp4", embedUrl: "" },
  { cat: "Кадры и ЗП", title: "Физ лицо", desc: "Карточка физического лица.", src: "Физ лицо.mp4", embedUrl: "" },
  { cat: "Кадры и ЗП", title: "Физ лицо2", desc: "Дополнительная инструкция по физлицу.", src: "Физ лицо2.mp4", embedUrl: "" },

  // --- Учет и инструкции ---
  { cat: "Учет и инструкции", title: "КБП План Загрузка", desc: "Загрузка плана финансирования в КБП.", src: "КБП План Загрузка.mp4", embedUrl: "" },
  { cat: "Учет и инструкции", title: "Списание ГСМ", desc: "Списание топлива и ГСМ.", src: "Списание ГСМ.mp4", embedUrl: "" },
  { cat: "Учет и инструкции", title: "Инструкция ГМС", desc: "Инструкция по ГМС.", src: "", embedUrl: "https://www.youtube.com/embed/TB8YgOlMkJA?si=NVgOWtcas-jrBVJu" }
];

let activeVideoIndex = null;

function getYouTubeWatchUrl(embedUrl) {
  if (!embedUrl) return "";
  try {
    const url = new URL(embedUrl);
    if (url.hostname.includes("youtube.com") && url.pathname.startsWith("/embed/")) {
      const id = url.pathname.replace("/embed/", "");
      return `https://youtu.be/${id}`;
    }
    return embedUrl;
  } catch {
    return embedUrl;
  }
}

function renderVideos(filterCat = "all") {
  const grid = document.getElementById("videosGrid");
  if (!grid) return;

  const items = filterCat === "all"
    ? VIDEOS.map((v, idx) => ({ ...v, idx }))
    : VIDEOS.map((v, idx) => ({ ...v, idx })).filter((v) => v.cat === filterCat);

  const playerHtml = activeVideoIndex !== null && VIDEOS[activeVideoIndex]
    ? (() => {
        const v = VIDEOS[activeVideoIndex];
        const watchUrl = getYouTubeWatchUrl(v.embedUrl);
        const mediaHtml = v.src
          ? `<video src="${v.src}" controls autoplay preload="metadata" playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000;"></video>`
          : v.embedUrl
            ? `<iframe src="${v.embedUrl}" title="${v.title}" frameborder="0" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`
            : `<div class="video-placeholder">Видео еще не добавлено.<br>Укажи <b>src</b> или <b>embedUrl</b> в <code>app.js</code>.</div>`;

        return `
          <div class="card video-player-box" style="grid-column: 1 / -1;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
              <div>
                <div class="card-tag">${v.cat}</div>
                <h3 style="margin-top:4px;">${v.title}</h3>
                <p class="muted">${v.desc}</p>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                ${watchUrl ? `<a class="btn btn-secondary" href="${watchUrl}" target="_blank" rel="noopener noreferrer">Открыть на YouTube ↗</a>` : ""}
                <button type="button" class="btn btn-secondary" id="closeVideoPlayerBtn">Закрыть плеер ✕</button>
              </div>
            </div>
            <div class="video-frame-wrap mt-16">${mediaHtml}</div>
          </div>`;
      })()
    : "";

  const listHtml = items.map((v) => `
    <div class="card video-card">
      <div class="card-tag">${v.cat}</div>
      <h3>${v.title}</h3>
      <p class="muted">${v.desc}</p>
      <div class="doc-actions mt-16">
        <button type="button" class="btn btn-primary" data-watch-idx="${v.idx}">Смотреть видео ▶</button>
      </div>
    </div>
  `).join("");

  grid.innerHTML = playerHtml + listHtml;

  document.getElementById("closeVideoPlayerBtn")?.addEventListener("click", () => {
    activeVideoIndex = null;
    renderVideos(filterCat);
  });

  grid.querySelectorAll("[data-watch-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeVideoIndex = Number(btn.dataset.watchIdx);
      renderVideos(filterCat);
      document.getElementById("tab-videos")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

const videoNavGroup = document.getElementById("videoNavGroup");
const videoNavToggle = document.getElementById("videoNavToggle");
const videoSubBtns = document.querySelectorAll("#videoSubmenu .nav-subbtn");

function openVideosTab(cat = "all") {
  if (isQuizActive) {
    alert("Сначала заверши тест или нажми «← К уровням», чтобы перейти в другие разделы.");
    return;
  }
  activeVideoIndex = null;

  document.querySelectorAll(".tab-panel").forEach((el) => el.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach((el) => el.classList.remove("active"));
  document.getElementById("searchResults")?.classList.add("hidden");

  document.getElementById("tab-videos")?.classList.add("active");
  videoNavToggle?.classList.add("active");

  videoSubBtns.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.vcat === cat);
  });

  const titleEl = document.getElementById("videoSectionTitle");
  if (titleEl) {
    titleEl.textContent = cat === "all" ? "Видеоинструкция — Все" : `Видеоинструкция — ${cat}`;
  }

  renderVideos(cat);
}

if (videoNavToggle && videoNavGroup) {
  videoNavToggle.addEventListener("click", () => {
    if (isQuizActive) {
      alert("Сначала заверши тест или нажми «← К уровням», чтобы перейти в другие разделы.");
      return;
    }
    const isOpen = videoNavGroup.classList.toggle("open");
    videoNavToggle.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) {
      const activeCat = document.querySelector("#videoSubmenu .nav-subbtn.active")?.dataset.vcat || "all";
      openVideosTab(activeCat);
    }
  });
}

videoSubBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (isQuizActive) {
      alert("Сначала заверши тест или нажми «← К уровням», чтобы перейти в другие разделы.");
      return;
    }
    videoNavGroup?.classList.add("open");
    videoNavToggle?.setAttribute("aria-expanded", "true");
    openVideosTab(btn.dataset.vcat);
  });
});

// Подменяем switchTab безопасно (без рекурсии)
const baseSwitchTab = switchTab;
window.switchTab = function (tabId) {
  if (isQuizActive && tabId !== "quiz") {
    alert("Сначала заверши тест или нажми «← К уровням», чтобы перейти в другие разделы.");
    return;
  }
  if (tabId === "videos") {
    videoNavGroup?.classList.add("open");
    videoNavToggle?.setAttribute("aria-expanded", "true");
    openVideosTab("all");
    return;
  }
  activeVideoIndex = null;
  videoNavGroup?.classList.remove("open");
  videoNavToggle?.setAttribute("aria-expanded", "false");
  baseSwitchTab(tabId);
};
switchTab = window.switchTab;

renderVideos("all");
// --- Вход для наставника и экспорт журнала ---
function openMentorLogin() {
  document.getElementById("mentorLoginBox")?.classList.remove("hidden");
  const errEl = document.getElementById("mentorAuthError");
  if (errEl) errEl.textContent = "";
}

function closeMentorLogin() {
  document.getElementById("mentorLoginBox")?.classList.add("hidden");
}

function setMentorUI(isMentor, email = "") {
  document.getElementById("mentorBadge")?.classList.toggle("hidden", !isMentor);
  document.getElementById("mentorExportBtn")?.classList.toggle("hidden", !isMentor);
  document.getElementById("mentorLogoutBtn")?.classList.toggle("hidden", !isMentor);
  document.getElementById("mentorJournalWrap")?.classList.toggle("hidden", !isMentor);
  document.getElementById("mentorLoginBtn")?.classList.toggle("hidden", isMentor);
  document.getElementById("mentorLockNotice")?.classList.toggle("hidden", isMentor);
  document.getElementById("mentorLoginBox")?.classList.add("hidden");

  const badge = document.getElementById("mentorBadge");
  if (badge && email) badge.textContent = `Наставник: ${email}`;
}
window.setMentorUI = setMentorUI;

async function mentorLogin() {
  const email = document.getElementById("mentorEmail")?.value.trim() || "";
  const pass = document.getElementById("mentorPassword")?.value || "";
  const errEl = document.getElementById("mentorAuthError");
  if (!email || !pass) {
    if (errEl) errEl.textContent = "Введи email и пароль.";
    return;
  }

  if (window.loginMentorFirebase) {
    const res = await window.loginMentorFirebase(email, pass);
    if (res.ok) {
      setMentorUI(true, res.email || email);
      if (window.loadLeaderboardFromFirebase) window.loadLeaderboardFromFirebase();
    } else if (errEl) {
      errEl.textContent = res.reason || "Неверный email или пароль.";
    }
  } else if (errEl) {
    errEl.textContent = "Не подключен Firebase Auth в firebase-config.js.";
  }
}

async function mentorLogout() {
  if (window.logoutMentorFirebase) {
    await window.logoutMentorFirebase();
  }
  setMentorUI(false);
}

function exportJournalCsv() {
  const rows = [...document.querySelectorAll("#leaderboardBody tr")];
  if (!rows.length) return;
  const csv = ["ФИО;Уровень;Результат;Процент;Дата"];
  rows.forEach((tr) => {
    const cols = [...tr.querySelectorAll("td")].map((td) => td.textContent.trim().replace(/;/g, ","));
    if (cols.length === 5) csv.push(cols.join(";"));
  });
  const blob = new Blob(["\uFEFF" + csv.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "journal_kbp.csv";
  a.click();
  URL.revokeObjectURL(url);
}
// --- Разбор ошибок, перемешивание вариантов и копирование проводок ---
let quizAnswerLog = [];
const shuffledOptionsMap = new Map();

function shuffleQuestionOptions(level, qIndex, q) {
  const key = `${level}:${qIndex}`;
  if (shuffledOptionsMap.has(key)) {
    return shuffledOptionsMap.get(key);
  }
  const indices = q.opts.map((_, idx) => idx);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const mapped = {
    opts: indices.map((origIdx) => q.opts[origIdx]),
    correctIdx: indices.indexOf(q.a)
  };
  shuffledOptionsMap.set(key, mapped);
  return mapped;
}

function renderMistakesReview() {
  const card = document.getElementById("quizResultCard");
  if (!card) return;

  let box = document.getElementById("quizMistakesBox");
  if (!box) {
    box = document.createElement("div");
    box.id = "quizMistakesBox";
    box.className = "mt-16";
    card.appendChild(box);
  }

  const mistakes = quizAnswerLog.filter((item) => !item.isCorrect);
  if (!mistakes.length) {
    box.innerHTML = `<div class="quiz-feedback">Ошибок нет — все вопросы решены верно!</div>`;
    return;
  }

  box.innerHTML = `
    <h3>Работа над ошибками (${mistakes.length})</h3>
    <ul class="clean-list mt-8">
      ${mistakes.map((m, i) => `
        <li>
          <b>${i + 1}. [${m.cat}] ${m.q}</b><br/>
          <span class="muted">Ваш ответ: ${m.userAnswer} · Правильно: <b>${m.correctAnswer}</b></span>
        </li>
      `).join("")}
    </ul>
  `;
}

function copyPostingLine(text, btn) {
  const done = () => {
    const old = btn.textContent;
    btn.textContent = "✓";
    setTimeout(() => (btn.textContent = old), 1200);
  };
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done).catch(() => {});
  } else {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } finally { ta.remove(); }
  }
}

// Делегирование для кнопок копирования проводок в таблице
document.getElementById("postingsTableBody")?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-copy-posting]");
  if (!btn) return;
  copyPostingLine(btn.dataset.copyPosting, btn);
});

// Переопределяем startQuiz с очисткой лога и перемешивания
const _baseStartQuiz = startQuiz;
startQuiz = function (levelOverride = null) {
  quizAnswerLog = [];
  shuffledOptionsMap.clear();
  const box = document.getElementById("quizMistakesBox");
  if (box) box.innerHTML = "";
  _baseStartQuiz(levelOverride);
};

// Переопределяем renderQuestion с перемешанными вариантами
renderQuestion = function () {
  const levelData = QUIZ_LEVELS[currentLevel];
  const q = levelData.questions[quizIndex];
  const shuffled = shuffleQuestionOptions(currentLevel, quizIndex, q);

  document.getElementById("quizLevelBadge").textContent = levelData.title;
  document.getElementById("quizCounter").textContent = `Вопрос ${quizIndex + 1} из ${levelData.questions.length}`;
  document.getElementById("quizLiveScore").textContent = `Верно: ${quizScore}`;
  document.getElementById("quizProgressFill").style.width = `${(quizIndex / levelData.questions.length) * 100}%`;
  document.getElementById("quizCategory").textContent = q.cat;
  document.getElementById("quizQuestion").textContent = q.q;
  document.getElementById("quizFeedback").classList.add("hidden");
  document.getElementById("quizNextBtn").classList.add("hidden");

  const optsDiv = document.getElementById("quizOptions");
  optsDiv.innerHTML = shuffled.opts.map(
    (opt, idx) => `<button type="button" class="quiz-opt" onclick="selectAnswer(${idx})">${opt}</button>`
  ).join("");
};

// Переопределяем selectAnswer с записью ответа в лог
selectAnswer = function (idx) {
  const q = QUIZ_LEVELS[currentLevel].questions[quizIndex];
  const shuffled = shuffleQuestionOptions(currentLevel, quizIndex, q);
  const buttons = document.querySelectorAll(".quiz-opt");
  buttons.forEach((b) => (b.disabled = true));

  const isCorrect = idx === shuffled.correctIdx;
  const fb = document.getElementById("quizFeedback");

  if (isCorrect) {
    quizScore++;
    buttons[idx].classList.add("correct");
    fb.textContent = "Верно! Отличная работа.";
  } else {
    buttons[idx].classList.add("wrong");
    buttons[shuffled.correctIdx].classList.add("correct");
    fb.textContent = `Неверно. Правильный ответ: ${shuffled.opts[shuffled.correctIdx]}`;
  }

  quizAnswerLog[quizIndex] = {
    cat: q.cat,
    q: q.q,
    userAnswer: shuffled.opts[idx] ?? "—",
    correctAnswer: shuffled.opts[shuffled.correctIdx],
    isCorrect
  };

  fb.classList.remove("hidden");
  document.getElementById("quizLiveScore").textContent = `Верно: ${quizScore}`;
  document.getElementById("quizNextBtn").classList.remove("hidden");
  document.getElementById("quizNextBtn").textContent =
    quizIndex === QUIZ_LEVELS[currentLevel].questions.length - 1 ? "Завершить уровень" : "Следующий вопрос →";
};

// Показываем разбор ошибок после завершения уровня
const _baseNextQuestion = nextQuestion;
nextQuestion = async function () {
  const isLast = quizIndex >= QUIZ_LEVELS[currentLevel].questions.length - 1;
  await _baseNextQuestion();
  if (isLast) {
    renderMistakesReview();
  }
};
