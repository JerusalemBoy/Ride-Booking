// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'strings.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class StringsEn extends Strings {
  StringsEn([String locale = 'en']) : super(locale);

  @override
  String get appPassenger => 'Navuka';

  @override
  String get appDriver => 'Navuka Driver';

  @override
  String get demoBanner => 'Demonstration: rides and payments are simulated.';

  @override
  String get retry => 'Try again';

  @override
  String get cancel => 'Cancel';

  @override
  String get close => 'Close';

  @override
  String get save => 'Save';

  @override
  String get done => 'Done';

  @override
  String get add => 'Add';

  @override
  String get remove => 'Remove';

  @override
  String get next => 'Next';

  @override
  String get skip => 'Skip';

  @override
  String get offline => 'No connection. Check your network and try again.';

  @override
  String get unexpected => 'Something went wrong. Try again.';

  @override
  String get onboardTitle1 => 'Go anywhere in the city';

  @override
  String get onboardBody1 => 'Book a bike, an auto or a car in a few taps.';

  @override
  String get onboardTitle2 => 'Know the fare first';

  @override
  String get onboardBody2 => 'See every charge before you book. The fare you agree to is the fare you pay, plus any extra waiting.';

  @override
  String get onboardTitle3 => 'Travel with care';

  @override
  String get onboardBody3 => 'Check the plate, give your code only when you are in, and share your trip with someone you trust.';

  @override
  String get getStarted => 'Get started';

  @override
  String get signInTitle => 'Enter your phone number';

  @override
  String get signInBody => 'We send a code to confirm it is you.';

  @override
  String get signInEmailTitle => 'Enter your email';

  @override
  String get phone => 'Phone number';

  @override
  String get email => 'Email';

  @override
  String get useEmail => 'Use email instead';

  @override
  String get usePhone => 'Use phone instead';

  @override
  String get sendCode => 'Send code';

  @override
  String get codeTitle => 'Enter the code';

  @override
  String codeSentTo(Object destination) {
    return 'Sent to $destination';
  }

  @override
  String get code => '6-digit code';

  @override
  String demoCode(Object code) {
    return 'Demonstration: no message was sent. Your code is $code.';
  }

  @override
  String get verify => 'Continue';

  @override
  String get changeDestination => 'Change number or email';

  @override
  String get demoAccounts => 'Demonstration accounts';

  @override
  String get yourName => 'What should we call you?';

  @override
  String get fullName => 'Full name';

  @override
  String get signOut => 'Sign out';

  @override
  String get navHome => 'Home';

  @override
  String get navTrips => 'Trips';

  @override
  String get navEarnings => 'Earnings';

  @override
  String get navAccount => 'Account';

  @override
  String get pickup => 'Pickup';

  @override
  String get destination => 'Destination';

  @override
  String get whereTo => 'Where to?';

  @override
  String get pickupFrom => 'Pickup from';

  @override
  String get useCurrentLocation => 'Use my current location';

  @override
  String get locationDenied => 'Location is off for this app. Turn it on in settings, or search for a pickup point.';

  @override
  String get outsideArea => 'We do not operate there yet. Choose a pickup point in Bengaluru.';

  @override
  String get searchPlace => 'Search for a place';

  @override
  String get noPlaces => 'No places found. Try another name, or choose a point on the map.';

  @override
  String get chooseOnMap => 'Choose on the map';

  @override
  String get moveMap => 'Move the map to place the pin';

  @override
  String get usePoint => 'Use this point';

  @override
  String get addStop => 'Add a stop';

  @override
  String stopN(Object n) {
    return 'Stop $n';
  }

  @override
  String get savedPlaces => 'Saved places';

  @override
  String get recentPlaces => 'Recent';

  @override
  String get seeFares => 'See fares';

  @override
  String get chooseRide => 'Choose a ride';

  @override
  String seatsN(int n) {
    String _temp0 = intl.Intl.pluralLogic(n, locale: localeName, other: '$n seats', one: '1 seat');
    return '$_temp0';
  }

  @override
  String minutesAway(Object n) {
    return '$n min away';
  }

  @override
  String get noneNearby => 'None nearby now';

  @override
  String tripMinutes(Object n) {
    return '$n min trip';
  }

  @override
  String get electric => 'Electric';

  @override
  String get simulatedRoute => 'Demonstration route. It does not follow real roads.';

  @override
  String get fareDetails => 'Fare details';

  @override
  String get fareBase => 'Base fare';

  @override
  String get fareDistance => 'Distance';

  @override
  String get fareTime => 'Time';

  @override
  String get fareMinimum => 'Minimum fare top-up';

  @override
  String fareSurge(Object x) {
    return 'Peak hours (${x}x)';
  }

  @override
  String get fareWaiting => 'Waiting';

  @override
  String get fareBooking => 'Booking fee';

  @override
  String fareDiscount(Object code) {
    return 'Discount $code';
  }

  @override
  String fareTax(Object percent) {
    return 'Tax ($percent%)';
  }

  @override
  String get fareDues => 'Earlier cancellation fee';

  @override
  String get fareCredit => 'Navuka credit';

  @override
  String get fareRounding => 'Rounding';

  @override
  String get fareTotal => 'You pay';

  @override
  String waitingPolicy(Object free, Object amount) {
    return '$free minutes of waiting are free, then $amount a minute.';
  }

  @override
  String cancelPolicy(Object minutes, Object percent, Object max) {
    return 'Cancelling is free until $minutes minutes after a driver accepts. After that it costs $percent% of the fare, at most $max.';
  }

  @override
  String get payWith => 'Pay with';

  @override
  String get cash => 'Cash';

  @override
  String get upi => 'UPI';

  @override
  String get card => 'Card';

  @override
  String get wallet => 'Wallet';

  @override
  String get promoCode => 'Promo code';

  @override
  String get apply => 'Apply';

  @override
  String promoApplied(Object code) {
    return '$code applied';
  }

  @override
  String get offers => 'Offers';

  @override
  String get noOffers => 'No offers for you right now.';

  @override
  String get now => 'Now';

  @override
  String get schedule => 'Schedule';

  @override
  String scheduledFor(Object time) {
    return 'For $time';
  }

  @override
  String get scheduleRule => 'Choose a time from 30 minutes to 7 days ahead.';

  @override
  String bookName(Object name, Object fare) {
    return 'Book $name, $fare';
  }

  @override
  String scheduleName(Object name, Object fare) {
    return 'Schedule $name, $fare';
  }

  @override
  String get fareExpired => 'These fares have expired.';

  @override
  String get refreshFares => 'Refresh fares';

  @override
  String get parcelTitle => 'Who receives the parcel?';

  @override
  String get recipientName => 'Recipient name';

  @override
  String get recipientPhone => 'Recipient phone';

  @override
  String get parcelWhat => 'What is in it?';

  @override
  String get parcelRule => 'Do not send cash, medicine, liquids, animals or anything dangerous.';

  @override
  String get stRequested => 'Ride scheduled';

  @override
  String get stSearching => 'Finding a driver';

  @override
  String get stAssigned => 'Driver assigned';

  @override
  String get stApproaching => 'Your driver is on the way';

  @override
  String get stArrived => 'Your driver is here';

  @override
  String get stVerified => 'Code checked';

  @override
  String get stStarted => 'On the way';

  @override
  String get stCompleted => 'You have arrived';

  @override
  String get stPaymentDue => 'Payment due';

  @override
  String get stPaid => 'Paid';

  @override
  String get stCancelled => 'Cancelled';

  @override
  String get stDisputed => 'Under review';

  @override
  String get stRefunded => 'Refunded';

  @override
  String get searchingBody => 'We ask the nearest drivers first and widen the search if they are busy.';

  @override
  String get scheduledBody => 'We start looking for a driver 15 minutes before your pickup time.';

  @override
  String etaPickup(Object n) {
    return 'Arrives in about $n min';
  }

  @override
  String etaDropoff(Object n) {
    return 'About $n min to go';
  }

  @override
  String get simulatedPosition => 'Simulated position';

  @override
  String get yourCode => 'Your trip code';

  @override
  String get codeAdvice => 'Tell the driver only after you check the plate and get in.';

  @override
  String get message => 'Message';

  @override
  String get messages => 'Messages';

  @override
  String get typeMessage => 'Write a message';

  @override
  String get send => 'Send';

  @override
  String get noMessages => 'No messages yet. Your phone number stays private.';

  @override
  String get shareTrip => 'Share trip';

  @override
  String get linkCopied => 'Link copied. Paste it in a message to someone you trust. It works until an hour after the trip.';

  @override
  String get safety => 'Safety';

  @override
  String get sosTitle => 'Emergency help';

  @override
  String sosWhat(Object number) {
    return 'Navuka cannot call the police or an ambulance for you. In danger, call $number yourself first.';
  }

  @override
  String callNumber(Object number) {
    return 'Call $number';
  }

  @override
  String get sosAlert => 'Alert Navuka support';

  @override
  String get sosSent => 'Navuka support can see your alert. No emergency service was contacted.';

  @override
  String sosContacts(Object n) {
    return 'Messages sent to your emergency contacts: $n.';
  }

  @override
  String sosContactsDemo(Object n) {
    return 'Demonstration: messages to $n emergency contacts were simulated, not sent.';
  }

  @override
  String get reportProblem => 'Report a problem';

  @override
  String get reportWhat => 'What happened?';

  @override
  String get reportSent => 'Report sent to Navuka support.';

  @override
  String get blockDriver => 'Block this driver';

  @override
  String get blockedDone => 'You will not be matched with this driver again.';

  @override
  String get cancelRide => 'Cancel ride';

  @override
  String get cancelFree => 'Cancelling is free now.';

  @override
  String cancelFee(Object amount) {
    return 'Cancelling now costs $amount. We add it to your next fare, and it goes to the driver.';
  }

  @override
  String get keepRide => 'Keep ride';

  @override
  String get reasonPlans => 'My plans changed';

  @override
  String get reasonWait => 'The wait is too long';

  @override
  String get reasonMistake => 'I booked by mistake';

  @override
  String get reasonDriver => 'The driver asked me to';

  @override
  String get noDriverFound => 'No driver was free nearby. You have not been charged.';

  @override
  String get bookAgain => 'Book again';

  @override
  String payCashBody(Object amount) {
    return 'Pay $amount to the driver in cash. The driver confirms it.';
  }

  @override
  String payNow(Object amount) {
    return 'Pay $amount';
  }

  @override
  String get payFailed => 'The last payment did not go through. You were not charged.';

  @override
  String get switchCash => 'Pay in cash instead';

  @override
  String get gatewayTitle => 'Simulated payment';

  @override
  String get gatewayBody => 'No money moves. Choose what the bank should answer.';

  @override
  String get gatewayApprove => 'Approve payment';

  @override
  String get gatewayDecline => 'Decline payment';

  @override
  String paidWith(Object method) {
    return 'Paid with $method';
  }

  @override
  String rateDriver(Object name) {
    return 'How was your ride with $name?';
  }

  @override
  String get ratePassenger => 'How was your passenger?';

  @override
  String starsN(Object n) {
    return '$n of 5 stars';
  }

  @override
  String get reviewOptional => 'Anything to add? (optional)';

  @override
  String get submitRating => 'Send rating';

  @override
  String get ratingThanks => 'Thank you. Your rating is saved.';

  @override
  String get receipt => 'Receipt';

  @override
  String rideCode(Object code) {
    return 'Ride $code';
  }

  @override
  String get problemFare => 'Question this fare';

  @override
  String get disputeBody => 'Tell us what is wrong. We read it and answer here.';

  @override
  String get disputeSent => 'Sent. The ride is under review.';

  @override
  String get tabUpcoming => 'Upcoming';

  @override
  String get tabActive => 'Active';

  @override
  String get tabCompleted => 'Completed';

  @override
  String get tabCancelled => 'Cancelled';

  @override
  String get noTripsUpcoming => 'No scheduled rides.';

  @override
  String get noTripsActive => 'No ride under way.';

  @override
  String get noTripsCompleted => 'Your finished rides appear here.';

  @override
  String get noTripsCancelled => 'No cancelled rides.';

  @override
  String get loadMore => 'Show more';

  @override
  String get language => 'Language';

  @override
  String get payments => 'Payments';

  @override
  String get noPayments => 'No payments yet.';

  @override
  String creditBalance(Object amount) {
    return 'Navuka credit: $amount. It is used on your next ride.';
  }

  @override
  String get emergencyContacts => 'Emergency contacts';

  @override
  String get contactsBody => 'We message these people when you raise an SOS. Add up to three.';

  @override
  String get notifications => 'Notifications';

  @override
  String get noNotifications => 'Nothing new.';

  @override
  String get notificationSettings => 'Notification settings';

  @override
  String get prefPush => 'Push notifications';

  @override
  String get prefSms => 'Text messages';

  @override
  String get prefEmail => 'Email';

  @override
  String get prefMarketing => 'Offers and news';

  @override
  String get help => 'Help';

  @override
  String get helpBody => 'Ask a question or make a complaint. We answer here.';

  @override
  String get subject => 'Subject';

  @override
  String get details => 'Details';

  @override
  String get sendRequest => 'Send request';

  @override
  String get requestSent => 'Sent. We answer here.';

  @override
  String get question => 'Question';

  @override
  String get complaint => 'Complaint';

  @override
  String get answered => 'Answered';

  @override
  String get waitingAnswer => 'Waiting for an answer';

  @override
  String get blockedDrivers => 'Blocked drivers';

  @override
  String get noBlocked => 'You have not blocked anyone.';

  @override
  String get unblock => 'Unblock';

  @override
  String get addPlace => 'Add a place';

  @override
  String get placeLabel => 'Name, such as Home or Work';

  @override
  String get noSaved => 'Save places you go to often.';

  @override
  String get deleteAccount => 'Delete account';

  @override
  String get deleteBody =>
      'This removes your name, contact details and saved places for good. Ride and payment records stay without your name, as the law requires.';

  @override
  String ntRideConfirmed(Object code) {
    return 'Your ride $code is booked.';
  }

  @override
  String get ntDriverAssigned => 'A driver accepted your ride.';

  @override
  String get ntDriverArrived => 'Your driver is at the pickup point.';

  @override
  String get ntRideStarted => 'Your trip has started.';

  @override
  String ntRideCompleted(Object amount) {
    return 'Your trip is complete. The fare is $amount.';
  }

  @override
  String ntRideCancelled(Object code) {
    return 'Ride $code was cancelled.';
  }

  @override
  String get ntReassigning => 'Your driver could not come. We are finding another.';

  @override
  String ntPayment(Object amount) {
    return 'Payment of $amount received.';
  }

  @override
  String ntRefund(Object amount) {
    return '$amount was refunded.';
  }

  @override
  String get ntDriverApproved => 'You are approved. You can go online.';

  @override
  String ntDriverRejected(Object note) {
    return 'Your application needs changes: $note';
  }

  @override
  String ntDriverSuspended(Object note) {
    return 'Your account is suspended: $note';
  }

  @override
  String ntDocRejected(Object note) {
    return 'A document needs changes: $note';
  }

  @override
  String ntDocExpiring(Object date) {
    return 'A document expires on $date. Upload a new one.';
  }

  @override
  String ntDispute(Object note) {
    return 'Your fare question was answered: $note';
  }

  @override
  String ntPayoutPaid(Object amount) {
    return 'Your withdrawal of $amount is paid.';
  }

  @override
  String ntPayoutRejected(Object amount) {
    return 'Your withdrawal of $amount was declined. The money is back in your balance.';
  }

  @override
  String get drRegisterTitle => 'Tell us about you and your vehicle';

  @override
  String get city => 'City';

  @override
  String get plate => 'Registration number';

  @override
  String get make => 'Make';

  @override
  String get model => 'Model';

  @override
  String get colour => 'Colour';

  @override
  String get electricVehicle => 'Electric vehicle';

  @override
  String get useVehicleFor => 'Use it for';

  @override
  String get permitUntil => 'Permit valid until';

  @override
  String get chooseDate => 'Choose a date';

  @override
  String get required => 'Fill this in';

  @override
  String get chooseOne => 'Choose at least one';

  @override
  String get saveContinue => 'Save and continue';

  @override
  String get documents => 'Documents';

  @override
  String get documentsBody => 'Upload each document as a clear photo or PDF, up to 5 MB. We review them before you can drive.';

  @override
  String get upload => 'Upload';

  @override
  String get replace => 'Replace';

  @override
  String get docNumber => 'Document number';

  @override
  String get docNumberHint => 'We keep only the last four characters.';

  @override
  String get expiresOn => 'Valid until';

  @override
  String get chooseFile => 'Choose file';

  @override
  String get docMissing => 'Not uploaded';

  @override
  String get docPending => 'Waiting for review';

  @override
  String get docApproved => 'Approved';

  @override
  String docRejected(Object note) {
    return 'Needs changes: $note';
  }

  @override
  String get optional => 'Optional';

  @override
  String get vsPending => 'We are reviewing your application';

  @override
  String get vsPendingBody => 'You can go online as soon as it is approved. We tell you here.';

  @override
  String get vsIncomplete => 'Finish your documents';

  @override
  String get vsRejected => 'Your application needs changes';

  @override
  String get vsSuspended => 'Your account is suspended';

  @override
  String get vsExpired => 'A document or permit needs renewal';

  @override
  String get openDocuments => 'Open documents';

  @override
  String get goOnline => 'Go online';

  @override
  String get goOffline => 'Go offline';

  @override
  String get youAreOnline => 'You are online';

  @override
  String get youAreOffline => 'You are offline';

  @override
  String get waitingRequests => 'Requests near you appear here.';

  @override
  String get offlineBody => 'Go online to receive requests. We use your location only while you are online.';

  @override
  String get demoGps => 'Demonstration: the app moves your position along the route for you.';

  @override
  String newRequest(Object category) {
    return 'New $category request';
  }

  @override
  String youEarn(Object amount) {
    return 'You earn $amount';
  }

  @override
  String pickupAway(Object km, Object n) {
    return '$km km to pickup, about $n min';
  }

  @override
  String tripLength(Object km) {
    return '$km km trip';
  }

  @override
  String secondsLeft(Object n) {
    return '$n seconds left';
  }

  @override
  String get accept => 'Accept';

  @override
  String get decline => 'Decline';

  @override
  String get goToPickup => 'Go to pickup';

  @override
  String get waitPassenger => 'Wait for the passenger';

  @override
  String get startTripTitle => 'Code is right. Start the trip.';

  @override
  String get goToDestination => 'Go to the destination';

  @override
  String get navigate => 'Navigate';

  @override
  String get arrived => 'I have arrived';

  @override
  String get askCode => 'Ask the passenger for their 4-digit code';

  @override
  String get checkCode => 'Check code';

  @override
  String get startTrip => 'Start trip';

  @override
  String get completeTrip => 'Complete trip';

  @override
  String collectCash(Object amount) {
    return 'Collect $amount in cash';
  }

  @override
  String get cashReceived => 'Cash received';

  @override
  String get passengerPaysApp => 'The passenger pays in the app. You can take the next ride.';

  @override
  String get giveUpRide => 'I cannot do this ride';

  @override
  String get giveUpBody => 'We look for another driver. Choose a reason.';

  @override
  String get rsVehicle => 'Vehicle problem';

  @override
  String get rsReach => 'I cannot reach the pickup';

  @override
  String get rsPersonal => 'Personal emergency';

  @override
  String get rsNoShow => 'Passenger did not come';

  @override
  String get rsOther => 'Another reason';

  @override
  String get rideLost => 'This ride was cancelled.';

  @override
  String get today => 'Today';

  @override
  String get thisWeek => 'This week';

  @override
  String get thisMonth => 'This month';

  @override
  String tripsTodayN(Object n) {
    return 'Trips today: $n';
  }

  @override
  String get balance => 'Balance';

  @override
  String get balanceBody => 'Your share of fares, less cash you collected.';

  @override
  String withdraw(Object amount) {
    return 'Withdraw $amount';
  }

  @override
  String withdrawOpen(Object amount) {
    return '$amount is on its way. Finance is reviewing it.';
  }

  @override
  String get withdrawDemo => 'Demonstration: withdrawals are simulated. No money moves.';

  @override
  String get linkAccount => 'Link a simulated bank account';

  @override
  String get last7Days => 'Last 7 days';

  @override
  String get transactions => 'Transactions';

  @override
  String get noTransactions => 'Your earnings appear here after your first trip.';

  @override
  String get kFare => 'Fare';

  @override
  String get kCommission => 'Commission';

  @override
  String get kCash => 'Cash you collected';

  @override
  String get kCancelFee => 'Cancellation fee';

  @override
  String get kBonus => 'Bonus';

  @override
  String get kSubscription => 'Subscription';

  @override
  String get kPayout => 'Withdrawal';

  @override
  String get kAdjustment => 'Adjustment';

  @override
  String get noTrips => 'No trips yet.';

  @override
  String get vehicle => 'Vehicle';

  @override
  String get editDetails => 'Change details';

  @override
  String get editWarning => 'Changing your details takes you offline until we approve them again.';

  @override
  String get reportIncident => 'Report an incident';

  @override
  String forPassenger(Object name) {
    return 'Passenger: $name';
  }

  @override
  String parcelFor(Object name, Object what) {
    return 'Parcel for $name: $what';
  }

  @override
  String get newDriver => 'New driver';

  @override
  String nearbyVehicles(Object n) {
    return 'Vehicles near you: $n';
  }

  @override
  String get mapLabel => 'Map';

  @override
  String useOffer(Object code) {
    return 'Use $code';
  }
}
