import { createContext, useContext } from 'react';
import type { Difference } from './core/compare.ts';
import type { IssueCode, Warning } from './core/request.ts';
import type { QrCode } from './qr/limits.ts';

export type Language = 'en' | 'ru' | 'kk';
type Translation = readonly [string, string, string];
export const LanguageContext = createContext<Language>('en');
const index = { en: 0, ru: 1, kk: 2 } as const;

const copy = {
  inspector: ['Inspector', 'Проверка', 'Тексеру'],
  dev: ['Developer kit', 'Разработчикам', 'Әзірлеушілерге'],
  guide: ['Guide', 'Инструкция', 'Нұсқаулық'],
  language: ['Language', 'Язык', 'Тіл'],
  theme: ['Toggle color theme', 'Сменить тему', 'Тақырыпты өзгерту'],
  mainTitle: ['Zcash payment inspector', 'Проверка платежа Zcash', 'Zcash төлемін тексеру'],
  tagline: [
    'Verify a payment link or QR code against a trusted invoice.',
    'Сверь платёжную ссылку или QR-код с исходным счётом.',
    'Төлем сілтемесін немесе QR-кодты бастапқы шотпен салыстыр.',
  ],
  request: ['Payment request', 'Запрос на оплату', 'Төлем сұрауы'],
  invoice: ['Trusted invoice', 'Исходный счёт', 'Бастапқы шот'],
  optional: ['Optional', 'Необязательно', 'Міндетті емес'],
  paymentLink: ['Payment link', 'Ссылка', 'Төлем сілтемесі'],
  paste: ['Paste', 'Вставить', 'Қою'],
  discard: [
    'Leave the cleared fields empty',
    'Оставить очищенные поля пустыми',
    'Тазартылған өрістерді бос қалдыру',
  ],
  oneLine: [
    'Paste a single line into each field. Use an invoice link for multiline memos.',
    'Вставляй одну строку в каждое поле. Для многострочного memo используй ссылку счёта.',
    'Әр өріске бір жолдан енгіз. Көп жолды хабар үшін шот сілтемесін қолдан.',
  ],
  pasteError: [
    'Clipboard unavailable. Paste with your keyboard.',
    'Буфер недоступен. Вставь текст с клавиатуры.',
    'Алмасу буфері қолжетімсіз. Мәтінді пернетақтамен қой.',
  ],
  manual: ['Enter details', 'Реквизиты', 'Деректер'],
  invoiceLink: ['Invoice link', 'Ссылка счёта', 'Шот сілтемесі'],
  uploadQR: ['QR image', 'QR-код', 'QR суреті'],
  network: ['Expected network', 'Ожидаемая сеть', 'Желі'],
  auto: ['Auto network', 'Сеть авто', 'Авто желі'],
  upload: [
    'Drop a QR image or browse',
    'Перетащи QR или выбери файл',
    'QR суретін сүйре немесе файл таңда',
  ],
  format: ['PNG only · up to 5 MiB', 'Только PNG · до 5 МиБ', 'Тек PNG · 5 МиБ дейін'],
  reading: ['Reading QR…', 'Читаю QR…', 'QR оқылуда…'],
  decoded: ['QR decoded', 'QR прочитан', 'QR оқылды'],
  remove: ['Remove image', 'Убрать изображение', 'Суретті жою'],
  pasteHint: ['Paste a ZIP-321 payment link', 'Вставь ссылку ZIP-321', 'ZIP-321 сілтемесін қой'],
  recipient: ['Recipient address', 'Адрес получателя', 'Алушының мекенжайы'],
  amount: ['Amount', 'Сумма', 'Сома'],
  memo: ['Memo', 'Сообщение (memo)', 'Хабар (memo)'],
  memoHint: ['Optional text', 'Если есть', 'Міндетті емес'],
  referenceHint: [
    'Use a separate, trusted source for these details.',
    'Возьми реквизиты из независимого источника.',
    'Деректерді бөлек, сенімді дереккөзден ал.',
  ],
  referenceLinkHint: [
    'Use the original invoice, including all recipients and memos.',
    'Нужен оригинал со всеми получателями и memo.',
    'Барлық алушы мен хабарды қамтитын шотты қолдан.',
  ],
  local: ['Processed locally', 'Проверка на устройстве', 'Құрылғыда тексеріледі'],
  private: [
    'Your data stays on this device.',
    'Данные остаются на устройстве.',
    'Деректер құрылғыда қалады.',
  ],
  submit: ['Inspect payment', 'Проверить платёж', 'Төлемді тексеру'],
  clear: ['Clear', 'Очистить', 'Тазарту'],
  backToDraft: ['Back to my inputs', 'Назад к моим данным', 'Деректеріме қайту'],
  memoMatches: ['Memo matches', 'Memo совпадает', 'Хабар сәйкес'],
  memoDiffers: ['Memo differs', 'Memo отличается', 'Хабар өзгеше'],
  chooseInvoice: [
    'Paste a trusted ZIP-321 invoice link or enter its details. With no invoice, this only decodes the request.',
    'Вставь исходную ссылку ZIP-321 или укажи реквизиты. Без счёта запрос только расшифровывается.',
    'Сенімді ZIP-321 шот сілтемесін қой немесе деректерін енгіз. Шот болмаса, сұрау тек оқылады.',
  ],
  examples: ['Try an example', 'Попробуй пример', 'Мысалды тексер'],
  testData: ['Testnet data', 'Тестовая сеть', 'Сынақ желісі'],
  match: ['Matching invoice', 'Счёт совпадает', 'Шот сәйкес'],
  matchHelp: [
    'Same details, different encoding',
    'Те же данные в другой записи',
    'Деректер бірдей, жазылуы әртүрлі',
  ],
  split: ['Extra recipient', 'Лишний получатель', 'Артық алушы'],
  splitHelp: [
    'Same total, split between two',
    'Сумма та же, адресов два',
    'Сома бірдей, алушы екеу',
  ],
  amountCase: ['Changed amount', 'Изменённая сумма', 'Өзгерген сома'],
  amountHelp: [
    '0.05 ZEC becomes 0.5 ZEC',
    'Вместо 0,05 ZEC уже 0,5 ZEC',
    '0,05 ZEC орнына 0,5 ZEC',
  ],
  powered: ['Built for Zcash Build Weekend', 'Для Zcash Build Weekend', 'Zcash Build Weekend үшін'],
  privacy: ['Privacy & limits', 'Приватность и ограничения', 'Құпиялылық пен шектеулер'],
  help: ['How it works', 'Как это работает', 'Қалай жұмыс істейді'],
  close: ['Close', 'Закрыть', 'Жабу'],
  edit: ['Edit inputs', 'Изменить данные', 'Деректерді өзгерту'],
  report: ['Inspection report', 'Отчёт о проверке', 'Тексеру есебі'],
  save: ['Export JSON', 'Скачать JSON', 'JSON жүктеу'],
  again: ['New inspection', 'Новая проверка', 'Қайта тексеру'],
  matchTitle: ['Invoice matches', 'Запрос совпадает со счётом', 'Сұрау шотқа сәйкес'],
  mismatchTitle: ['Invoice mismatch', 'Запрос отличается от счёта', 'Сұрау шотқа сәйкес емес'],
  inspectedTitle: ['Request decoded', 'Запрос прочитан', 'Сұрау оқылды'],
  independentInvoiceTitle: [
    'Independent invoice needed',
    'Нужен независимый счёт',
    'Тәуелсіз шот қажет',
  ],
  notComparedDesc: [
    'Request decoded. No comparison verdict was issued.',
    'Запрос прочитан. Результата сверки нет.',
    'Сұрау оқылды. Салыстыру нәтижесі жоқ.',
  ],
  matchDesc: [
    'All payment fields match the supplied invoice. This does not verify ownership or settlement.',
    'Все платёжные поля совпали. Владелец адреса и факт оплаты не проверялись.',
    'Барлық төлем деректері сәйкес. Мекенжай иесі мен төлем фактісі тексерілмеді.',
  ],
  mismatchDesc: [
    'Review the differences with the sender before using this request.',
    'Перед оплатой уточни расхождения у отправителя счёта.',
    'Төлем алдында айырмашылықтарды шот жіберушімен нақтыла.',
  ],
  inspectedDesc: [
    'No invoice supplied. Recipient identity and amounts are unverified.',
    'Счёт не указан. Получатели и суммы не сверены.',
    'Шот берілмеді. Алушылар мен сомалар салыстырылмады.',
  ],
  invError: ['Check the trusted invoice', 'Проверь исходный счёт', 'Бастапқы шотты тексер'],
  reqError: ['Check the payment request', 'Проверь запрос на оплату', 'Төлем сұрауын тексер'],
  total: ['Requested total', 'Запрошено', 'Сұралған сома'],
  expectedTotal: ['Invoice total', 'По счёту', 'Шот сомасы'],
  payees: ['Payment outputs', 'Платежей', 'Төлемдер'],
  inputNet: ['Network', 'Сеть', 'Желі'],
  unspecified: ['Not specified', 'Не задано', 'Көрсетілмеген'],
  difference: ['Differences', 'Расхождения', 'Айырмашылықтар'],
  actual: ['In the request', 'В запросе', 'Сұрауда'],
  expected: ['On the invoice', 'В счёте', 'Шотта'],
  recipients: ['Decoded payments', 'Детали платежей', 'Төлем мәліметтері'],
  output: ['Output index', 'Индекс платежа', 'Төлем индексі'],
  warnings: ['Review notes', 'На что обратить внимание', 'Ескертпелер'],
  transparent: ['Transparent', 'Прозрачный', 'Ашық'],
  mixed: ['Mixed receivers', 'Смешанный адрес', 'Аралас мекенжай'],
  label: ['Label', 'Метка', 'Белгі'],
  message: ['Message', 'Сообщение', 'Хабарлама'],
  extraFields: ['Optional parameters', 'Дополнительные поля', 'Қосымша өрістер'],
  receivers: ['Receivers', 'Типы получателей', 'Алушы түрлері'],
  reveal: ['Show memo', 'Показать memo', 'Хабарды көрсету'],
  hide: ['Hide memo', 'Скрыть memo', 'Хабарды жасыру'],
  empty: ['Empty', 'Пусто', 'Бос'],
  raw: ['Raw bytes in hex', 'Байты в hex', 'Байттар, hex'],
  copy: ['Copy', 'Копировать', 'Көшіру'],
  copied: ['Copied', 'Скопировано', 'Көшірілді'],
  failedCopy: ['Select text to copy', 'Выдели текст вручную', 'Мәтінді қолмен таңда'],
  redacted: [
    'JSON excludes addresses, amounts, memo text and labels.',
    'В JSON нет адресов, сумм, текста memo и меток.',
    'JSON файлына мекенжай, сома, хабарлар мен белгілер кірмейді.',
  ],
  missingUri: [
    'Paste a Zcash link or select a QR image.',
    'Вставь ссылку Zcash или выбери QR-код.',
    'Zcash сілтемесін қой немесе QR таңда.',
  ],
  openReference: ['Add an invoice', 'Добавить счёт', 'Шотты қосу'],
  replaceReference: ['Replace invoice', 'Заменить счёт', 'Шотты ауыстыру'],
  guideOne: [
    'Start with the QR or payment link you received. Pick a specific network if you know it.',
    'Загрузи полученный QR или вставь ссылку. Если знаешь сеть, укажи её.',
    'Алған QR-кодты жүкте немесе сілтемені қой. Желі белгілі болса, оны таңда.',
  ],
  guideTwo: [
    'Use an independent invoice from your checkout or the merchant. Pasting the same untrusted request twice cannot establish trust.',
    'Возьми оригинал из учётной системы или у продавца. Повторная вставка подозрительной ссылки ничего не доказывает.',
    'Бастапқы шотты дүкеннен немесе есеп жүйесінен ал. Бір сілтемені екі рет қою оның сенімділігін растамайды.',
  ],
  guideThree: [
    'A comparison checks every address, amount and memo, including duplicates. A trusted link also captures labels and other parameters. Missing fields count as differences.',
    'Сверяются все адреса, суммы, memo и повторы. Ссылка счёта позволяет указать также метки и другие поля. Пропуски считаются расхождением.',
    'Барлық мекенжай, сома, хабар және қайталанған төлемдер салыстырылады. Шот сілтемесі қосымша өрістерді де қамтиды. Жоқ өріс айырмашылық болып саналады.',
  ],
  privacyOne: [
    'Inputs are processed in memory on this device. No account, analytics, wallet connection or blockchain lookup. Clear discards the current inputs. Clipboard copies and downloaded reports stay with you.',
    'Проверка идёт в памяти устройства. Нет аккаунтов, аналитики, подключения кошелька или запросов в блокчейн. Очистка сбрасывает форму. Буфер обмена и скачанные файлы остаются у тебя.',
    'Тексеру құрылғы жадысында өтеді. Аккаунт, аналитика, әмиянға қосылу немесе блокчейнге сұрау жоқ. Тазарту пішінді босатады. Көшірілген мәтін мен жүктелген файлдар өзіңде қалады.',
  ],
  privacyTwo: [
    'A match only describes the two inputs. It cannot prove who owns an address, what a wallet will sign, or that a payment was made. Never enter private keys or recovery phrases.',
    'Совпадение касается только введённых данных. Оно не доказывает, кому принадлежит адрес, что подпишет кошелёк и прошла ли оплата. Никогда не вводи приватные ключи и сид-фразы.',
    'Сәйкестік тек берілген деректерге қатысты. Ол мекенжай иесін, әмиян неге қол қоятынын не төлем жасалғанын дәлелдемейді. Жеке кілттер мен қалпына келтіру сөздерін енгізбе.',
  ],
  privacyThree: [
    'The memo in a QR or link is readable by anyone with that request. No funds are sent. Use testnet examples only.',
    'Текст memo в QR или ссылке доступен каждому, у кого есть запрос. Приложение не отправляет деньги. Примеры предназначены для тестовой сети.',
    'QR мен сілтемедегі хабарды сұрауы бар кез келген адам оқи алады. Қолданба ақша жібермейді. Мысалдар тек сынақ желісіне арналған.',
  ],
  devTitle: ['Developer kit', 'Инструменты разработчика', 'Әзірлеуші құралдары'],
  devSubtitle: [
    'Run the same invoice checks in your checkout tests.',
    'Добавь ту же проверку в автотесты своего магазина.',
    'Дәл осы тексеруді дүкеннің автотесттеріне қос.',
  ],
  fixtureTitle: ['Testnet fixtures', 'Тестовые данные', 'Сынақ деректері'],
  fixtureText: [
    'Download the trusted invoice and a QR image, then compare them in the inspector.',
    'Скачай исходный счёт и QR-код, затем сравни их в приложении.',
    'Бастапқы шот пен QR-кодты жүктеп, қолданбада салыстыр.',
  ],
  commandTitle: ['Command line', 'Командная строка', 'Командалық жол'],
  commandHelp: [
    'From the project root with Node 22.18+ and npm ci. This demo exits with code 1.',
    'Запусти в папке проекта с Node 22.18+ после npm ci. У этого примера код выхода 1.',
    'Жоба түбірінде Node 22.18+ арқылы npm ci соңынан іске қос. Мысалдың шығу коды 1.',
  ],
  exit: ['Exit codes', 'Коды завершения', 'Шығу кодтары'],
  invalid: ['Invalid input', 'Ошибка ввода', 'Қате деректер'],
  noComparison: ['Not compared', 'Без сверки', 'Салыстырылмады'],
  compatibility: ['Wallet compatibility', 'Совместимость кошельков', 'Әмияндармен үйлесімділік'],
  versionNote: [
    'Zodl for iOS 3.7.2 rejected multi-recipient requests after earlier handling only the first. Check your wallet version. These notes come from release documentation, not a live wallet test.',
    'Zodl для iOS 3.7.2 стал отклонять запросы с несколькими получателями. Раньше обрабатывался только первый. Проверь версию кошелька. Это сведения из журнала изменений, живой тест мы не проводили.',
    'iOS үшін Zodl 3.7.2 бірнеше алушысы бар сұрауларды қабылдамайды. Бұрын тек бірінші алушы өңделген. Әмиян нұсқасын тексер. Бұл дерек өзгерістер журналынан алынды, тікелей тест өткізілген жоқ.',
  ],
  readMore: ['Release notes', 'Изменения', 'Өзгерістер'],
  networkAmbiguous: ['Testnet or Regtest', 'Testnet или Regtest', 'Testnet немесе Regtest'],
  titleExample: ['Testnet example', 'Тестовый пример', 'Сынақ мысалы'],
} satisfies Record<string, Translation>;

const problems = {
  INVALID_URI: [
    'Use a single zcash: link with no spaces or line breaks.',
    'Нужна одна ссылка zcash: без пробелов и переносов.',
    'Бос орынсыз, бір жолдық zcash: сілтемесін қолдан.',
  ],
  INVALID_PARAM: [
    'Check the parameter spelling, index and encoding.',
    'Проверь имя, номер и кодировку параметра.',
    'Параметр атауын, нөмірін және кодталуын тексер.',
  ],
  DUPLICATE_PARAM: [
    'A payment contains the same parameter twice.',
    'У одного платежа два одинаковых параметра.',
    'Бір төлемде бір параметр екі рет берілген.',
  ],
  MISSING_ADDRESS: [
    'One payment has fields but no recipient address.',
    'У одного платежа не указан адрес.',
    'Бір төлемде алушы мекенжайы жоқ.',
  ],
  NO_PAYMENTS: [
    'The request has no recipients.',
    'В запросе нет получателей.',
    'Сұрауда алушылар жоқ.',
  ],
  INVALID_AMOUNT: [
    'Enter ZEC using a decimal point and up to 8 decimals. Maximum 21,000,000 ZEC.',
    'Введи сумму до 21 000 000 ZEC через точку, до 8 знаков после неё.',
    'Соманы нүктемен, үтірден кейін 8 таңбаға дейін енгіз. Шегі 21 000 000 ZEC.',
  ],
  INVALID_MEMO: [
    'Use unpadded base64url in a link. Maximum 512 decoded bytes.',
    'В ссылке нужен base64url без знаков =. Максимум 512 байт после декодирования.',
    'Сілтемеде = таңбасыз base64url қолдан. Шегі 512 байт.',
  ],
  MEMO_NOT_ALLOWED: [
    'This receiver cannot accept a memo.',
    'Этот адрес не принимает memo.',
    'Бұл мекенжай хабар қабылдамайды.',
  ],
  ZERO_TRANSPARENT_AMOUNT: [
    'A transparent payment cannot be zero.',
    'Прозрачный платёж не может быть нулевым.',
    'Ашық төлем нөлге тең болмауы тиіс.',
  ],
  UNSUPPORTED_REQUIRED_PARAM: [
    'This link requires an unsupported feature.',
    'Ссылка требует неподдерживаемую функцию.',
    'Сілтемеге қолданылмайтын функция қажет.',
  ],
  INVALID_ADDRESS: [
    'Check the complete Zcash address and its checksum.',
    'Проверь полный адрес Zcash и его контрольную сумму.',
    'Толық Zcash мекенжайын және бақылау сомасын тексер.',
  ],
  UNSUPPORTED_ADDRESS: [
    'Sprout addresses are not supported.',
    'Адреса Sprout не поддерживаются.',
    'Sprout мекенжайы қолданылмайды.',
  ],
  WRONG_NETWORK: [
    'The selected network or the recipient networks do not agree.',
    'Адреса из разных сетей или не соответствуют выбранной сети.',
    'Мекенжайлар әртүрлі желіге тиесілі немесе таңдалған желіге сәйкес емес.',
  ],
  TOTAL_TOO_LARGE: [
    'The sum exceeds 21,000,000 ZEC.',
    'Общая сумма больше 21 000 000 ZEC.',
    'Жиынтық сома 21 000 000 ZEC-тен асады.',
  ],
  INPUT_TOO_LARGE: [
    'Limit exceeded. Use up to 16,384 characters, 2,048 per address and 128 payments.',
    'Лимит в 16 384 символа, 2 048 на адрес или 128 платежей превышен.',
    'Шектеу 16 384 таңба, әр мекенжайға 2 048 таңба және 128 төлем.',
  ],
  INVOICE_AMOUNT_REQUIRED: [
    'Give every invoice recipient a specific amount.',
    'Укажи сумму для каждого получателя счёта.',
    'Шоттағы әр алушыға соманы көрсет.',
  ],
  WALLET_SYNTAX: [
    'Wallets may interpret this differently. Use lowercase zcash: and field names, with no empty or bare parameters.',
    'Кошельки могут прочитать запрос по-разному. Используй строчные zcash: и имена полей, убери пустые параметры и проверь знаки =.',
    'Әмияндар сұрауды әртүрлі оқуы мүмкін. zcash: пен өріс атауларын кіші әріппен жазып, бос параметрлерді алып таста.',
  ],
  INVALID_ASSET: [
    'Invalid asset request. Only ZEC can be compared here.',
    'Ошибка актива. Сверка доступна только для ZEC.',
    'Актив сұрауы қате. Тек ZEC салыстырылады.',
  ],
  AMOUNT_AND_ASSET: [
    'An output cannot contain both amount and req-asset.',
    'В одном платеже нельзя совмещать amount и req-asset.',
    'Бір төлемде amount және req-asset қатар берілмейді.',
  ],
  UNSUPPORTED_ASSET: [
    'Only ZEC payment requests are supported.',
    'Поддерживаются только запросы ZEC.',
    'Тек ZEC төлем сұраулары қолданылады.',
  ],
  UNKNOWN_RECEIVER: [
    'An unknown receiver prevents this check.',
    'Неизвестный тип получателя. Проверка невозможна.',
    'Алушы түрі белгісіз. Тексеру мүмкін емес.',
  ],
  IMAGE_FORMAT: [
    'Choose a complete, non-interlaced PNG with up to 8 bits per channel.',
    'Выбери целый статичный PNG без чересстрочной развёртки, до 8 бит на канал.',
    'Бүтін, жоларалық жаймасы жоқ PNG таңда. Әр арна 8 битке дейін болуы керек.',
  ],
  IMAGE_PNG_ONLY: [
    'JPEG is not supported. Export the image as PNG and try again.',
    'JPEG не поддерживается. Сохрани изображение в PNG и попробуй снова.',
    'JPEG пішіміне қолдау көрсетілмейді. Суретті PNG пішімінде сақтап, қайта көр.',
  ],
  IMAGE_ALPHA: [
    'Transparency can hide a QR. Use an opaque PNG.',
    'Прозрачность может скрыть QR. Выбери непрозрачный PNG.',
    'Мөлдірлік QR-кодты жасыруы мүмкін. Мөлдір емес PNG таңда.',
  ],
  IMAGE_SIZE: [
    'Limit 5 MiB, 12 megapixels and 6,000 pixels per side.',
    'Лимит 5 МиБ, 12 Мп и 6 000 пикселей по каждой стороне.',
    'Шегі 5 МиБ, 12 Мп және әр жағы 6 000 пиксель.',
  ],
  QR_MISSING: [
    'No readable QR found. Try a sharper image with a clear margin.',
    'QR не найден. Выбери чёткое изображение с полями.',
    'QR табылмады. Жиектері анық суретті таңда.',
  ],
  QR_MULTIPLE: [
    'More than one QR detected. Use a single code from a trusted source.',
    'Найдено несколько QR. Выбери изображение с одним кодом.',
    'Бірнеше QR табылды. Бір коды бар суретті таңда.',
  ],
  QR_ENCODING: [
    'The QR payload is incomplete or contains non-URI bytes.',
    'QR неполный или содержит недопустимые символы.',
    'QR толық емес немесе жарамсыз таңбалар бар.',
  ],
  QR_TIMEOUT: [
    'Reading timed out. Try a smaller image.',
    'Время чтения истекло. Попробуй изображение поменьше.',
    'Оқу уақыты өтті. Кішірек суретті таңда.',
  ],
  QR_UNAVAILABLE: [
    'QR reader unavailable. Try a different image or paste the payment link.',
    'Не удалось прочитать QR. Попробуй другой файл или вставь ссылку.',
    'QR оқылмады. Басқа суретті таңда немесе сілтемені қой.',
  ],
} satisfies Record<IssueCode | QrCode, Translation>;

const notes = {
  IDENTICAL_INPUTS: [
    'The links are identical. Use original order details from your own records or the merchant.',
    'Ссылки идентичны. Возьми исходные данные заказа из своей системы или у продавца.',
    'Сілтемелер бірдей. Тапсырыстың бастапқы деректерін өз жүйеңнен немесе сатушыдан ал.',
  ],
  MULTIPLE: [
    'This link asks for multiple payments. Some wallets reject these requests or only read one output.',
    'В ссылке несколько платежей. Некоторые кошельки отклоняют их или читают только один.',
    'Сілтемеде бірнеше төлем бар. Кей әмиян оларды қабылдамайды немесе тек біреуін оқиды.',
  ],
  TRANSPARENT: [
    'A transparent output exposes its destination and amount on the public chain.',
    'Адрес и сумма прозрачного платежа видны в блокчейне.',
    'Ашық төлем мекенжайы мен сомасы блокчейнде көрінеді.',
  ],
  TRANSPARENT_FALLBACK: [
    'A unified address includes a transparent receiver. Check which one your wallet selects.',
    'Единый адрес включает прозрачный вариант. Проверь выбор кошелька.',
    'Бірыңғай мекенжайда ашық нұсқа да бар. Әмиян таңдауын тексер.',
  ],
  AMOUNT_OPEN: [
    'An amount is unspecified. The complete total is unknown.',
    'Одна из сумм не задана. Итог неизвестен.',
    'Бір сома көрсетілмеген. Жалпы сома белгісіз.',
  ],
  ZERO_VALUE: [
    'At least one payment requests zero ZEC.',
    'Есть платёж на ноль ZEC.',
    'Кемінде бір төлем нөл ZEC сұрайды.',
  ],
  EXTENSIONS: [
    'Optional extension fields may be ignored by wallets.',
    'Кошелёк может пропустить дополнительные поля.',
    'Әмиян қосымша өрістерді елемеуі мүмкін.',
  ],
  INVISIBLE_TEXT: [
    'Text contains control or invisible characters, shown by their Unicode values.',
    'В тексте есть управляющие или скрытые символы. Они показаны кодами Unicode.',
    'Мәтіндегі көрінбейтін таңбалар Unicode кодтарымен көрсетілген.',
  ],
  BINARY_MEMO: [
    'A memo contains binary data. Compare the exact bytes.',
    'В memo есть двоичные данные. Сверь байты.',
    'Хабарда екілік деректер бар. Байттарды салыстыр.',
  ],
} satisfies Record<Warning, Translation>;

const changes = {
  address: ['Different address', 'Другой адрес', 'Басқа мекенжай'],
  amount: ['Amount changed', 'Другая сумма', 'Сома өзгерген'],
  memo: ['Memo changed', 'Изменён memo', 'Хабар өзгерген'],
  label: ['Label changed', 'Изменена метка', 'Белгі өзгерген'],
  message: ['Message changed', 'Изменено сообщение', 'Хабарлама өзгерген'],
  extensions: ['Extra fields differ', 'Различаются доп. поля', 'Қосымша өрістер әртүрлі'],
  network: ['Network mismatch', 'Разные сети', 'Желілер әртүрлі'],
  extra: ['Extra recipient', 'Лишний получатель', 'Артық алушы'],
  missing: ['Missing recipient', 'Нет получателя', 'Алушы жетіспейді'],
} satisfies Record<Difference['kind'], Translation>;

export function useCopy() {
  const language = useContext(LanguageContext);
  const i = index[language];
  return {
    language,
    t: (key: keyof typeof copy) => copy[key][i],
    issue: (key: keyof typeof problems) => problems[key][i],
    note: (key: Warning) => notes[key][i],
    change: (key: Difference['kind']) => changes[key][i],
  };
}
