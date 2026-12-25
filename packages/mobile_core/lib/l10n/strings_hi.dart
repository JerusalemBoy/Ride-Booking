// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'strings.dart';

// ignore_for_file: type=lint

/// The translations for Hindi (`hi`).
class StringsHi extends Strings {
  StringsHi([String locale = 'hi']) : super(locale);

  @override
  String get appPassenger => 'नवुका';

  @override
  String get appDriver => 'नवुका ड्राइवर';

  @override
  String get demoBanner => 'डेमो: यात्राएँ और भुगतान असली नहीं हैं।';

  @override
  String get retry => 'फिर कोशिश करें';

  @override
  String get cancel => 'रद्द करें';

  @override
  String get close => 'बंद करें';

  @override
  String get save => 'सेव करें';

  @override
  String get done => 'हो गया';

  @override
  String get add => 'जोड़ें';

  @override
  String get remove => 'हटाएँ';

  @override
  String get next => 'आगे';

  @override
  String get skip => 'छोड़ें';

  @override
  String get offline => 'कनेक्शन नहीं है। नेटवर्क जाँचें और फिर कोशिश करें।';

  @override
  String get unexpected => 'कुछ गड़बड़ हो गई। फिर कोशिश करें।';

  @override
  String get onboardTitle1 => 'शहर में कहीं भी जाएँ';

  @override
  String get onboardBody1 => 'कुछ ही टैप में बाइक, ऑटो या कार बुक करें।';

  @override
  String get onboardTitle2 => 'किराया पहले जानें';

  @override
  String get onboardBody2 => 'बुक करने से पहले हर शुल्क देखें। तय किराया ही देना होगा, साथ में केवल अतिरिक्त इंतज़ार का शुल्क।';

  @override
  String get onboardTitle3 => 'सुरक्षित सफ़र करें';

  @override
  String get onboardBody3 => 'नंबर प्लेट जाँचें, बैठने के बाद ही कोड दें, और किसी भरोसेमंद के साथ यात्रा साझा करें।';

  @override
  String get getStarted => 'शुरू करें';

  @override
  String get signInTitle => 'अपना फ़ोन नंबर डालें';

  @override
  String get signInBody => 'पुष्टि के लिए हम एक कोड भेजेंगे।';

  @override
  String get signInEmailTitle => 'अपना ईमेल डालें';

  @override
  String get phone => 'फ़ोन नंबर';

  @override
  String get email => 'ईमेल';

  @override
  String get useEmail => 'इसके बजाय ईमेल इस्तेमाल करें';

  @override
  String get usePhone => 'इसके बजाय फ़ोन इस्तेमाल करें';

  @override
  String get sendCode => 'कोड भेजें';

  @override
  String get codeTitle => 'कोड डालें';

  @override
  String codeSentTo(Object destination) {
    return '$destination पर भेजा गया';
  }

  @override
  String get code => '6 अंकों का कोड';

  @override
  String demoCode(Object code) {
    return 'डेमो: कोई संदेश नहीं भेजा गया। आपका कोड $code है।';
  }

  @override
  String get verify => 'जारी रखें';

  @override
  String get changeDestination => 'नंबर या ईमेल बदलें';

  @override
  String get demoAccounts => 'डेमो खाते';

  @override
  String get yourName => 'आपका नाम क्या है?';

  @override
  String get fullName => 'पूरा नाम';

  @override
  String get signOut => 'साइन आउट';

  @override
  String get navHome => 'होम';

  @override
  String get navTrips => 'यात्राएँ';

  @override
  String get navEarnings => 'कमाई';

  @override
  String get navAccount => 'खाता';

  @override
  String get pickup => 'पिकअप';

  @override
  String get destination => 'गंतव्य';

  @override
  String get whereTo => 'कहाँ जाना है?';

  @override
  String get pickupFrom => 'पिकअप स्थान';

  @override
  String get useCurrentLocation => 'मेरी मौजूदा लोकेशन इस्तेमाल करें';

  @override
  String get locationDenied => 'इस ऐप के लिए लोकेशन बंद है। सेटिंग में चालू करें या पिकअप स्थान खोजें।';

  @override
  String get outsideArea => 'हम अभी वहाँ सेवा नहीं देते। बेंगलुरु में पिकअप चुनें।';

  @override
  String get searchPlace => 'जगह खोजें';

  @override
  String get noPlaces => 'कोई जगह नहीं मिली। दूसरा नाम आज़माएँ या नक्शे पर चुनें।';

  @override
  String get chooseOnMap => 'नक्शे पर चुनें';

  @override
  String get moveMap => 'पिन रखने के लिए नक्शा खिसकाएँ';

  @override
  String get usePoint => 'यह स्थान चुनें';

  @override
  String get addStop => 'स्टॉप जोड़ें';

  @override
  String stopN(Object n) {
    return 'स्टॉप $n';
  }

  @override
  String get savedPlaces => 'सेव की गई जगहें';

  @override
  String get recentPlaces => 'हाल की';

  @override
  String get seeFares => 'किराया देखें';

  @override
  String get chooseRide => 'सवारी चुनें';

  @override
  String seatsN(int n) {
    String _temp0 = intl.Intl.pluralLogic(n, locale: localeName, other: '$n सीटें', one: '1 सीट');
    return '$_temp0';
  }

  @override
  String minutesAway(Object n) {
    return '$n मिनट दूर';
  }

  @override
  String get noneNearby => 'अभी पास में कोई नहीं';

  @override
  String tripMinutes(Object n) {
    return '$n मिनट की यात्रा';
  }

  @override
  String get electric => 'इलेक्ट्रिक';

  @override
  String get simulatedRoute => 'डेमो रास्ता। यह असली सड़कों पर नहीं है।';

  @override
  String get fareDetails => 'किराये का विवरण';

  @override
  String get fareBase => 'मूल किराया';

  @override
  String get fareDistance => 'दूरी';

  @override
  String get fareTime => 'समय';

  @override
  String get fareMinimum => 'न्यूनतम किराये की पूर्ति';

  @override
  String fareSurge(Object x) {
    return 'व्यस्त समय (${x}x)';
  }

  @override
  String get fareWaiting => 'इंतज़ार';

  @override
  String get fareBooking => 'बुकिंग शुल्क';

  @override
  String fareDiscount(Object code) {
    return 'छूट $code';
  }

  @override
  String fareTax(Object percent) {
    return 'कर ($percent%)';
  }

  @override
  String get fareDues => 'पिछला रद्दीकरण शुल्क';

  @override
  String get fareCredit => 'नवुका क्रेडिट';

  @override
  String get fareRounding => 'राउंडिंग';

  @override
  String get fareTotal => 'आप देंगे';

  @override
  String waitingPolicy(Object free, Object amount) {
    return '$free मिनट इंतज़ार मुफ़्त है, फिर $amount प्रति मिनट।';
  }

  @override
  String cancelPolicy(Object minutes, Object percent, Object max) {
    return 'ड्राइवर के स्वीकार करने के $minutes मिनट बाद तक रद्द करना मुफ़्त है। उसके बाद किराये का $percent%, अधिकतम $max।';
  }

  @override
  String get payWith => 'भुगतान का तरीका';

  @override
  String get cash => 'नकद';

  @override
  String get upi => 'यूपीआई';

  @override
  String get card => 'कार्ड';

  @override
  String get wallet => 'वॉलेट';

  @override
  String get promoCode => 'प्रोमो कोड';

  @override
  String get apply => 'लागू करें';

  @override
  String promoApplied(Object code) {
    return '$code लागू हुआ';
  }

  @override
  String get offers => 'ऑफ़र';

  @override
  String get noOffers => 'अभी आपके लिए कोई ऑफ़र नहीं है।';

  @override
  String get now => 'अभी';

  @override
  String get schedule => 'समय तय करें';

  @override
  String scheduledFor(Object time) {
    return '$time के लिए';
  }

  @override
  String get scheduleRule => '30 मिनट से 7 दिन आगे तक का समय चुनें।';

  @override
  String bookName(Object name, Object fare) {
    return '$name बुक करें, $fare';
  }

  @override
  String scheduleName(Object name, Object fare) {
    return '$name तय करें, $fare';
  }

  @override
  String get fareExpired => 'ये किराये अब मान्य नहीं हैं।';

  @override
  String get refreshFares => 'किराया फिर देखें';

  @override
  String get parcelTitle => 'पार्सल किसे मिलेगा?';

  @override
  String get recipientName => 'पाने वाले का नाम';

  @override
  String get recipientPhone => 'पाने वाले का फ़ोन';

  @override
  String get parcelWhat => 'इसमें क्या है?';

  @override
  String get parcelRule => 'नकदी, दवा, तरल, जानवर या कोई खतरनाक चीज़ न भेजें।';

  @override
  String get stRequested => 'यात्रा तय है';

  @override
  String get stSearching => 'ड्राइवर खोज रहे हैं';

  @override
  String get stAssigned => 'ड्राइवर मिल गया';

  @override
  String get stApproaching => 'आपका ड्राइवर आ रहा है';

  @override
  String get stArrived => 'आपका ड्राइवर आ गया है';

  @override
  String get stVerified => 'कोड सही है';

  @override
  String get stStarted => 'यात्रा जारी है';

  @override
  String get stCompleted => 'आप पहुँच गए';

  @override
  String get stPaymentDue => 'भुगतान बाकी';

  @override
  String get stPaid => 'भुगतान हो गया';

  @override
  String get stCancelled => 'रद्द';

  @override
  String get stDisputed => 'समीक्षा में';

  @override
  String get stRefunded => 'पैसे लौटाए गए';

  @override
  String get searchingBody => 'हम पहले सबसे पास के ड्राइवरों से पूछते हैं, फिर दायरा बढ़ाते हैं।';

  @override
  String get scheduledBody => 'हम पिकअप से 15 मिनट पहले ड्राइवर खोजना शुरू करेंगे।';

  @override
  String etaPickup(Object n) {
    return 'लगभग $n मिनट में पहुँचेगा';
  }

  @override
  String etaDropoff(Object n) {
    return 'लगभग $n मिनट बाकी';
  }

  @override
  String get simulatedPosition => 'नकली लोकेशन';

  @override
  String get yourCode => 'आपका यात्रा कोड';

  @override
  String get codeAdvice => 'नंबर प्लेट जाँचकर बैठने के बाद ही ड्राइवर को बताएँ।';

  @override
  String get message => 'संदेश';

  @override
  String get messages => 'संदेश';

  @override
  String get typeMessage => 'संदेश लिखें';

  @override
  String get send => 'भेजें';

  @override
  String get noMessages => 'अभी कोई संदेश नहीं। आपका फ़ोन नंबर निजी रहता है।';

  @override
  String get shareTrip => 'यात्रा साझा करें';

  @override
  String get linkCopied => 'लिंक कॉपी हो गया। किसी भरोसेमंद को भेजें। यह यात्रा के एक घंटे बाद तक चलेगा।';

  @override
  String get safety => 'सुरक्षा';

  @override
  String get sosTitle => 'आपातकालीन मदद';

  @override
  String sosWhat(Object number) {
    return 'नवुका आपके लिए पुलिस या एम्बुलेंस नहीं बुला सकता। खतरे में पहले खुद $number पर कॉल करें।';
  }

  @override
  String callNumber(Object number) {
    return '$number पर कॉल करें';
  }

  @override
  String get sosAlert => 'नवुका सपोर्ट को बताएँ';

  @override
  String get sosSent => 'नवुका सपोर्ट आपकी सूचना देख सकता है। किसी आपातकालीन सेवा से संपर्क नहीं किया गया।';

  @override
  String sosContacts(Object n) {
    return 'आपके आपातकालीन संपर्कों को भेजे गए संदेश: $n।';
  }

  @override
  String sosContactsDemo(Object n) {
    return 'डेमो: $n आपातकालीन संपर्कों को संदेश नकली थे, भेजे नहीं गए।';
  }

  @override
  String get reportProblem => 'समस्या बताएँ';

  @override
  String get reportWhat => 'क्या हुआ?';

  @override
  String get reportSent => 'रिपोर्ट नवुका सपोर्ट को भेज दी गई।';

  @override
  String get blockDriver => 'इस ड्राइवर को ब्लॉक करें';

  @override
  String get blockedDone => 'यह ड्राइवर आपको फिर नहीं मिलेगा।';

  @override
  String get cancelRide => 'यात्रा रद्द करें';

  @override
  String get cancelFree => 'अभी रद्द करना मुफ़्त है।';

  @override
  String cancelFee(Object amount) {
    return 'अभी रद्द करने पर $amount लगेंगे। यह अगले किराये में जुड़ेगा और ड्राइवर को मिलेगा।';
  }

  @override
  String get keepRide => 'यात्रा रखें';

  @override
  String get reasonPlans => 'मेरी योजना बदल गई';

  @override
  String get reasonWait => 'इंतज़ार बहुत लंबा है';

  @override
  String get reasonMistake => 'गलती से बुक किया';

  @override
  String get reasonDriver => 'ड्राइवर ने कहा';

  @override
  String get noDriverFound => 'पास में कोई ड्राइवर खाली नहीं था। आपसे कोई शुल्क नहीं लिया गया।';

  @override
  String get bookAgain => 'फिर बुक करें';

  @override
  String payCashBody(Object amount) {
    return 'ड्राइवर को $amount नकद दें। ड्राइवर पुष्टि करेगा।';
  }

  @override
  String payNow(Object amount) {
    return '$amount का भुगतान करें';
  }

  @override
  String get payFailed => 'पिछला भुगतान नहीं हुआ। आपसे पैसे नहीं लिए गए।';

  @override
  String get switchCash => 'इसके बजाय नकद दें';

  @override
  String get gatewayTitle => 'नकली भुगतान';

  @override
  String get gatewayBody => 'कोई पैसा नहीं कटेगा। चुनें कि बैंक क्या जवाब दे।';

  @override
  String get gatewayApprove => 'भुगतान मंज़ूर करें';

  @override
  String get gatewayDecline => 'भुगतान अस्वीकार करें';

  @override
  String paidWith(Object method) {
    return '$method से भुगतान हुआ';
  }

  @override
  String rateDriver(Object name) {
    return '$name के साथ यात्रा कैसी रही?';
  }

  @override
  String get ratePassenger => 'यात्री कैसा था?';

  @override
  String starsN(Object n) {
    return '5 में से $n स्टार';
  }

  @override
  String get reviewOptional => 'कुछ और कहना है? (वैकल्पिक)';

  @override
  String get submitRating => 'रेटिंग भेजें';

  @override
  String get ratingThanks => 'धन्यवाद। आपकी रेटिंग सेव हो गई।';

  @override
  String get receipt => 'रसीद';

  @override
  String rideCode(Object code) {
    return 'यात्रा $code';
  }

  @override
  String get problemFare => 'इस किराये पर सवाल करें';

  @override
  String get disputeBody => 'बताएँ क्या गलत है। हम पढ़कर यहीं जवाब देंगे।';

  @override
  String get disputeSent => 'भेज दिया। यात्रा की समीक्षा हो रही है।';

  @override
  String get tabUpcoming => 'आने वाली';

  @override
  String get tabActive => 'जारी';

  @override
  String get tabCompleted => 'पूरी';

  @override
  String get tabCancelled => 'रद्द';

  @override
  String get noTripsUpcoming => 'कोई तय यात्रा नहीं।';

  @override
  String get noTripsActive => 'कोई यात्रा जारी नहीं।';

  @override
  String get noTripsCompleted => 'पूरी हुई यात्राएँ यहाँ दिखेंगी।';

  @override
  String get noTripsCancelled => 'कोई रद्द यात्रा नहीं।';

  @override
  String get loadMore => 'और दिखाएँ';

  @override
  String get language => 'भाषा';

  @override
  String get payments => 'भुगतान';

  @override
  String get noPayments => 'अभी कोई भुगतान नहीं।';

  @override
  String creditBalance(Object amount) {
    return 'नवुका क्रेडिट: $amount। यह अगली यात्रा में लगेगा।';
  }

  @override
  String get emergencyContacts => 'आपातकालीन संपर्क';

  @override
  String get contactsBody => 'SOS पर हम इन्हें संदेश भेजते हैं। तीन तक जोड़ें।';

  @override
  String get notifications => 'सूचनाएँ';

  @override
  String get noNotifications => 'कुछ नया नहीं।';

  @override
  String get notificationSettings => 'सूचना सेटिंग';

  @override
  String get prefPush => 'पुश सूचनाएँ';

  @override
  String get prefSms => 'एसएमएस';

  @override
  String get prefEmail => 'ईमेल';

  @override
  String get prefMarketing => 'ऑफ़र और समाचार';

  @override
  String get help => 'मदद';

  @override
  String get helpBody => 'सवाल पूछें या शिकायत करें। हम यहीं जवाब देंगे।';

  @override
  String get subject => 'विषय';

  @override
  String get details => 'विवरण';

  @override
  String get sendRequest => 'अनुरोध भेजें';

  @override
  String get requestSent => 'भेज दिया। हम यहीं जवाब देंगे।';

  @override
  String get question => 'सवाल';

  @override
  String get complaint => 'शिकायत';

  @override
  String get answered => 'जवाब दिया गया';

  @override
  String get waitingAnswer => 'जवाब का इंतज़ार';

  @override
  String get blockedDrivers => 'ब्लॉक किए ड्राइवर';

  @override
  String get noBlocked => 'आपने किसी को ब्लॉक नहीं किया है।';

  @override
  String get unblock => 'अनब्लॉक करें';

  @override
  String get addPlace => 'जगह जोड़ें';

  @override
  String get placeLabel => 'नाम, जैसे घर या ऑफ़िस';

  @override
  String get noSaved => 'जहाँ अक्सर जाते हैं, वे जगहें सेव करें।';

  @override
  String get deleteAccount => 'खाता हटाएँ';

  @override
  String get deleteBody =>
      'इससे आपका नाम, संपर्क और सेव की गई जगहें हमेशा के लिए हट जाएँगी। कानून के अनुसार यात्रा और भुगतान रिकॉर्ड बिना नाम के रहेंगे।';

  @override
  String ntRideConfirmed(Object code) {
    return 'आपकी यात्रा $code बुक हो गई।';
  }

  @override
  String get ntDriverAssigned => 'ड्राइवर ने आपकी यात्रा स्वीकार की।';

  @override
  String get ntDriverArrived => 'आपका ड्राइवर पिकअप पर है।';

  @override
  String get ntRideStarted => 'आपकी यात्रा शुरू हो गई।';

  @override
  String ntRideCompleted(Object amount) {
    return 'यात्रा पूरी हुई। किराया $amount है।';
  }

  @override
  String ntRideCancelled(Object code) {
    return 'यात्रा $code रद्द हुई।';
  }

  @override
  String get ntReassigning => 'आपका ड्राइवर नहीं आ सका। हम दूसरा खोज रहे हैं।';

  @override
  String ntPayment(Object amount) {
    return '$amount का भुगतान मिला।';
  }

  @override
  String ntRefund(Object amount) {
    return '$amount लौटाए गए।';
  }

  @override
  String get ntDriverApproved => 'आप स्वीकृत हैं। आप ऑनलाइन जा सकते हैं।';

  @override
  String ntDriverRejected(Object note) {
    return 'आपके आवेदन में बदलाव चाहिए: $note';
  }

  @override
  String ntDriverSuspended(Object note) {
    return 'आपका खाता निलंबित है: $note';
  }

  @override
  String ntDocRejected(Object note) {
    return 'एक दस्तावेज़ में बदलाव चाहिए: $note';
  }

  @override
  String ntDocExpiring(Object date) {
    return 'एक दस्तावेज़ $date को समाप्त होगा। नया अपलोड करें।';
  }

  @override
  String ntDispute(Object note) {
    return 'किराये के सवाल का जवाब: $note';
  }

  @override
  String ntPayoutPaid(Object amount) {
    return '$amount की निकासी हो गई।';
  }

  @override
  String ntPayoutRejected(Object amount) {
    return '$amount की निकासी अस्वीकार हुई। पैसा बैलेंस में वापस है।';
  }

  @override
  String get drRegisterTitle => 'अपने और वाहन के बारे में बताएँ';

  @override
  String get city => 'शहर';

  @override
  String get plate => 'रजिस्ट्रेशन नंबर';

  @override
  String get make => 'कंपनी';

  @override
  String get model => 'मॉडल';

  @override
  String get colour => 'रंग';

  @override
  String get electricVehicle => 'इलेक्ट्रिक वाहन';

  @override
  String get useVehicleFor => 'किसके लिए इस्तेमाल करेंगे';

  @override
  String get permitUntil => 'परमिट कब तक मान्य';

  @override
  String get chooseDate => 'तारीख चुनें';

  @override
  String get required => 'इसे भरें';

  @override
  String get chooseOne => 'कम से कम एक चुनें';

  @override
  String get saveContinue => 'सेव करके आगे बढ़ें';

  @override
  String get documents => 'दस्तावेज़';

  @override
  String get documentsBody => 'हर दस्तावेज़ की साफ़ फ़ोटो या PDF अपलोड करें, 5 MB तक। गाड़ी चलाने से पहले हम जाँच करेंगे।';

  @override
  String get upload => 'अपलोड करें';

  @override
  String get replace => 'बदलें';

  @override
  String get docNumber => 'दस्तावेज़ नंबर';

  @override
  String get docNumberHint => 'हम केवल आखिरी चार अक्षर रखते हैं।';

  @override
  String get expiresOn => 'कब तक मान्य';

  @override
  String get chooseFile => 'फ़ाइल चुनें';

  @override
  String get docMissing => 'अपलोड नहीं किया';

  @override
  String get docPending => 'समीक्षा बाकी';

  @override
  String get docApproved => 'स्वीकृत';

  @override
  String docRejected(Object note) {
    return 'बदलाव चाहिए: $note';
  }

  @override
  String get optional => 'वैकल्पिक';

  @override
  String get vsPending => 'हम आपके आवेदन की समीक्षा कर रहे हैं';

  @override
  String get vsPendingBody => 'मंज़ूरी मिलते ही आप ऑनलाइन जा सकते हैं। हम यहीं बताएँगे।';

  @override
  String get vsIncomplete => 'अपने दस्तावेज़ पूरे करें';

  @override
  String get vsRejected => 'आपके आवेदन में बदलाव चाहिए';

  @override
  String get vsSuspended => 'आपका खाता निलंबित है';

  @override
  String get vsExpired => 'किसी दस्तावेज़ या परमिट का नवीनीकरण चाहिए';

  @override
  String get openDocuments => 'दस्तावेज़ खोलें';

  @override
  String get goOnline => 'ऑनलाइन जाएँ';

  @override
  String get goOffline => 'ऑफ़लाइन जाएँ';

  @override
  String get youAreOnline => 'आप ऑनलाइन हैं';

  @override
  String get youAreOffline => 'आप ऑफ़लाइन हैं';

  @override
  String get waitingRequests => 'आपके पास के अनुरोध यहाँ दिखेंगे।';

  @override
  String get offlineBody => 'अनुरोध पाने के लिए ऑनलाइन जाएँ। हम आपकी लोकेशन केवल ऑनलाइन रहने पर इस्तेमाल करते हैं।';

  @override
  String get demoGps => 'डेमो: ऐप आपकी लोकेशन खुद रास्ते पर आगे बढ़ाता है।';

  @override
  String newRequest(Object category) {
    return 'नया $category अनुरोध';
  }

  @override
  String youEarn(Object amount) {
    return 'आपकी कमाई $amount';
  }

  @override
  String pickupAway(Object km, Object n) {
    return 'पिकअप $km किमी, लगभग $n मिनट';
  }

  @override
  String tripLength(Object km) {
    return '$km किमी की यात्रा';
  }

  @override
  String secondsLeft(Object n) {
    return '$n सेकंड बाकी';
  }

  @override
  String get accept => 'स्वीकार करें';

  @override
  String get decline => 'मना करें';

  @override
  String get goToPickup => 'पिकअप पर जाएँ';

  @override
  String get waitPassenger => 'यात्री का इंतज़ार करें';

  @override
  String get startTripTitle => 'कोड सही है। यात्रा शुरू करें।';

  @override
  String get goToDestination => 'गंतव्य पर जाएँ';

  @override
  String get navigate => 'रास्ता देखें';

  @override
  String get arrived => 'मैं पहुँच गया';

  @override
  String get askCode => 'यात्री से 4 अंकों का कोड पूछें';

  @override
  String get checkCode => 'कोड जाँचें';

  @override
  String get startTrip => 'यात्रा शुरू करें';

  @override
  String get completeTrip => 'यात्रा पूरी करें';

  @override
  String collectCash(Object amount) {
    return '$amount नकद लें';
  }

  @override
  String get cashReceived => 'नकद मिल गया';

  @override
  String get passengerPaysApp => 'यात्री ऐप में भुगतान करेगा। आप अगली सवारी ले सकते हैं।';

  @override
  String get giveUpRide => 'मैं यह सवारी नहीं कर सकता';

  @override
  String get giveUpBody => 'हम दूसरा ड्राइवर खोजेंगे। कारण चुनें।';

  @override
  String get rsVehicle => 'वाहन में समस्या';

  @override
  String get rsReach => 'पिकअप तक नहीं पहुँच सकता';

  @override
  String get rsPersonal => 'निजी आपात स्थिति';

  @override
  String get rsNoShow => 'यात्री नहीं आया';

  @override
  String get rsOther => 'कोई और कारण';

  @override
  String get rideLost => 'यह यात्रा रद्द हो गई।';

  @override
  String get today => 'आज';

  @override
  String get thisWeek => 'इस सप्ताह';

  @override
  String get thisMonth => 'इस महीने';

  @override
  String tripsTodayN(Object n) {
    return 'आज की यात्राएँ: $n';
  }

  @override
  String get balance => 'बैलेंस';

  @override
  String get balanceBody => 'किराये में आपका हिस्सा, लिए गए नकद को घटाकर।';

  @override
  String withdraw(Object amount) {
    return '$amount निकालें';
  }

  @override
  String withdrawOpen(Object amount) {
    return '$amount की निकासी की समीक्षा हो रही है।';
  }

  @override
  String get withdrawDemo => 'डेमो: निकासी नकली है। कोई पैसा नहीं जाता।';

  @override
  String get linkAccount => 'नकली बैंक खाता जोड़ें';

  @override
  String get last7Days => 'पिछले 7 दिन';

  @override
  String get transactions => 'लेन-देन';

  @override
  String get noTransactions => 'पहली यात्रा के बाद कमाई यहाँ दिखेगी।';

  @override
  String get kFare => 'किराया';

  @override
  String get kCommission => 'कमीशन';

  @override
  String get kCash => 'आपने लिया नकद';

  @override
  String get kCancelFee => 'रद्दीकरण शुल्क';

  @override
  String get kBonus => 'बोनस';

  @override
  String get kSubscription => 'सदस्यता';

  @override
  String get kPayout => 'निकासी';

  @override
  String get kAdjustment => 'समायोजन';

  @override
  String get noTrips => 'अभी कोई यात्रा नहीं।';

  @override
  String get vehicle => 'वाहन';

  @override
  String get editDetails => 'विवरण बदलें';

  @override
  String get editWarning => 'विवरण बदलने पर दोबारा मंज़ूरी तक आप ऑफ़लाइन रहेंगे।';

  @override
  String get reportIncident => 'घटना की रिपोर्ट करें';

  @override
  String forPassenger(Object name) {
    return 'यात्री: $name';
  }

  @override
  String parcelFor(Object name, Object what) {
    return '$name के लिए पार्सल: $what';
  }

  @override
  String get newDriver => 'नया ड्राइवर';

  @override
  String nearbyVehicles(Object n) {
    return 'आपके पास वाहन: $n';
  }

  @override
  String get mapLabel => 'नक्शा';

  @override
  String useOffer(Object code) {
    return '$code इस्तेमाल करें';
  }
}
