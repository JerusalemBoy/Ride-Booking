import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'strings_en.dart';
import 'strings_hi.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of Strings
/// returned by `Strings.of(context)`.
///
/// Applications need to include `Strings.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/strings.dart';
///
/// return MaterialApp(
///   localizationsDelegates: Strings.localizationsDelegates,
///   supportedLocales: Strings.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the Strings.supportedLocales
/// property.
abstract class Strings {
  Strings(String locale) : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static Strings of(BuildContext context) {
    return Localizations.of<Strings>(context, Strings)!;
  }

  static const LocalizationsDelegate<Strings> delegate = _StringsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegates.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates = <LocalizationsDelegate<dynamic>>[
    delegate,
    ...GlobalMaterialLocalizations.delegates,
  ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[Locale('en'), Locale('hi')];

  /// No description provided for @appPassenger.
  ///
  /// In en, this message translates to:
  /// **'Navuka'**
  String get appPassenger;

  /// No description provided for @appDriver.
  ///
  /// In en, this message translates to:
  /// **'Navuka Driver'**
  String get appDriver;

  /// No description provided for @demoBanner.
  ///
  /// In en, this message translates to:
  /// **'Demonstration: rides and payments are simulated.'**
  String get demoBanner;

  /// No description provided for @retry.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get retry;

  /// No description provided for @cancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancel;

  /// No description provided for @close.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get close;

  /// No description provided for @save.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get save;

  /// No description provided for @done.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get done;

  /// No description provided for @add.
  ///
  /// In en, this message translates to:
  /// **'Add'**
  String get add;

  /// No description provided for @remove.
  ///
  /// In en, this message translates to:
  /// **'Remove'**
  String get remove;

  /// No description provided for @next.
  ///
  /// In en, this message translates to:
  /// **'Next'**
  String get next;

  /// No description provided for @skip.
  ///
  /// In en, this message translates to:
  /// **'Skip'**
  String get skip;

  /// No description provided for @offline.
  ///
  /// In en, this message translates to:
  /// **'No connection. Check your network and try again.'**
  String get offline;

  /// No description provided for @unexpected.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong. Try again.'**
  String get unexpected;

  /// No description provided for @onboardTitle1.
  ///
  /// In en, this message translates to:
  /// **'Go anywhere in the city'**
  String get onboardTitle1;

  /// No description provided for @onboardBody1.
  ///
  /// In en, this message translates to:
  /// **'Book a bike, an auto or a car in a few taps.'**
  String get onboardBody1;

  /// No description provided for @onboardTitle2.
  ///
  /// In en, this message translates to:
  /// **'Know the fare first'**
  String get onboardTitle2;

  /// No description provided for @onboardBody2.
  ///
  /// In en, this message translates to:
  /// **'See every charge before you book. The fare you agree to is the fare you pay, plus any extra waiting.'**
  String get onboardBody2;

  /// No description provided for @onboardTitle3.
  ///
  /// In en, this message translates to:
  /// **'Travel with care'**
  String get onboardTitle3;

  /// No description provided for @onboardBody3.
  ///
  /// In en, this message translates to:
  /// **'Check the plate, give your code only when you are in, and share your trip with someone you trust.'**
  String get onboardBody3;

  /// No description provided for @getStarted.
  ///
  /// In en, this message translates to:
  /// **'Get started'**
  String get getStarted;

  /// No description provided for @signInTitle.
  ///
  /// In en, this message translates to:
  /// **'Enter your phone number'**
  String get signInTitle;

  /// No description provided for @signInBody.
  ///
  /// In en, this message translates to:
  /// **'We send a code to confirm it is you.'**
  String get signInBody;

  /// No description provided for @signInEmailTitle.
  ///
  /// In en, this message translates to:
  /// **'Enter your email'**
  String get signInEmailTitle;

  /// No description provided for @phone.
  ///
  /// In en, this message translates to:
  /// **'Phone number'**
  String get phone;

  /// No description provided for @email.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get email;

  /// No description provided for @useEmail.
  ///
  /// In en, this message translates to:
  /// **'Use email instead'**
  String get useEmail;

  /// No description provided for @usePhone.
  ///
  /// In en, this message translates to:
  /// **'Use phone instead'**
  String get usePhone;

  /// No description provided for @sendCode.
  ///
  /// In en, this message translates to:
  /// **'Send code'**
  String get sendCode;

  /// No description provided for @codeTitle.
  ///
  /// In en, this message translates to:
  /// **'Enter the code'**
  String get codeTitle;

  /// No description provided for @codeSentTo.
  ///
  /// In en, this message translates to:
  /// **'Sent to {destination}'**
  String codeSentTo(Object destination);

  /// No description provided for @code.
  ///
  /// In en, this message translates to:
  /// **'6-digit code'**
  String get code;

  /// No description provided for @demoCode.
  ///
  /// In en, this message translates to:
  /// **'Demonstration: no message was sent. Your code is {code}.'**
  String demoCode(Object code);

  /// No description provided for @verify.
  ///
  /// In en, this message translates to:
  /// **'Continue'**
  String get verify;

  /// No description provided for @changeDestination.
  ///
  /// In en, this message translates to:
  /// **'Change number or email'**
  String get changeDestination;

  /// No description provided for @demoAccounts.
  ///
  /// In en, this message translates to:
  /// **'Demonstration accounts'**
  String get demoAccounts;

  /// No description provided for @yourName.
  ///
  /// In en, this message translates to:
  /// **'What should we call you?'**
  String get yourName;

  /// No description provided for @fullName.
  ///
  /// In en, this message translates to:
  /// **'Full name'**
  String get fullName;

  /// No description provided for @signOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get signOut;

  /// No description provided for @navHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get navHome;

  /// No description provided for @navTrips.
  ///
  /// In en, this message translates to:
  /// **'Trips'**
  String get navTrips;

  /// No description provided for @navEarnings.
  ///
  /// In en, this message translates to:
  /// **'Earnings'**
  String get navEarnings;

  /// No description provided for @navAccount.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get navAccount;

  /// No description provided for @pickup.
  ///
  /// In en, this message translates to:
  /// **'Pickup'**
  String get pickup;

  /// No description provided for @destination.
  ///
  /// In en, this message translates to:
  /// **'Destination'**
  String get destination;

  /// No description provided for @whereTo.
  ///
  /// In en, this message translates to:
  /// **'Where to?'**
  String get whereTo;

  /// No description provided for @pickupFrom.
  ///
  /// In en, this message translates to:
  /// **'Pickup from'**
  String get pickupFrom;

  /// No description provided for @useCurrentLocation.
  ///
  /// In en, this message translates to:
  /// **'Use my current location'**
  String get useCurrentLocation;

  /// No description provided for @locationDenied.
  ///
  /// In en, this message translates to:
  /// **'Location is off for this app. Turn it on in settings, or search for a pickup point.'**
  String get locationDenied;

  /// No description provided for @outsideArea.
  ///
  /// In en, this message translates to:
  /// **'We do not operate there yet. Choose a pickup point in Bengaluru.'**
  String get outsideArea;

  /// No description provided for @searchPlace.
  ///
  /// In en, this message translates to:
  /// **'Search for a place'**
  String get searchPlace;

  /// No description provided for @noPlaces.
  ///
  /// In en, this message translates to:
  /// **'No places found. Try another name, or choose a point on the map.'**
  String get noPlaces;

  /// No description provided for @chooseOnMap.
  ///
  /// In en, this message translates to:
  /// **'Choose on the map'**
  String get chooseOnMap;

  /// No description provided for @moveMap.
  ///
  /// In en, this message translates to:
  /// **'Move the map to place the pin'**
  String get moveMap;

  /// No description provided for @usePoint.
  ///
  /// In en, this message translates to:
  /// **'Use this point'**
  String get usePoint;

  /// No description provided for @addStop.
  ///
  /// In en, this message translates to:
  /// **'Add a stop'**
  String get addStop;

  /// No description provided for @stopN.
  ///
  /// In en, this message translates to:
  /// **'Stop {n}'**
  String stopN(Object n);

  /// No description provided for @savedPlaces.
  ///
  /// In en, this message translates to:
  /// **'Saved places'**
  String get savedPlaces;

  /// No description provided for @recentPlaces.
  ///
  /// In en, this message translates to:
  /// **'Recent'**
  String get recentPlaces;

  /// No description provided for @seeFares.
  ///
  /// In en, this message translates to:
  /// **'See fares'**
  String get seeFares;

  /// No description provided for @chooseRide.
  ///
  /// In en, this message translates to:
  /// **'Choose a ride'**
  String get chooseRide;

  /// No description provided for @seatsN.
  ///
  /// In en, this message translates to:
  /// **'{n, plural, =1{1 seat} other{{n} seats}}'**
  String seatsN(int n);

  /// No description provided for @minutesAway.
  ///
  /// In en, this message translates to:
  /// **'{n} min away'**
  String minutesAway(Object n);

  /// No description provided for @noneNearby.
  ///
  /// In en, this message translates to:
  /// **'None nearby now'**
  String get noneNearby;

  /// No description provided for @tripMinutes.
  ///
  /// In en, this message translates to:
  /// **'{n} min trip'**
  String tripMinutes(Object n);

  /// No description provided for @electric.
  ///
  /// In en, this message translates to:
  /// **'Electric'**
  String get electric;

  /// No description provided for @simulatedRoute.
  ///
  /// In en, this message translates to:
  /// **'Demonstration route. It does not follow real roads.'**
  String get simulatedRoute;

  /// No description provided for @fareDetails.
  ///
  /// In en, this message translates to:
  /// **'Fare details'**
  String get fareDetails;

  /// No description provided for @fareBase.
  ///
  /// In en, this message translates to:
  /// **'Base fare'**
  String get fareBase;

  /// No description provided for @fareDistance.
  ///
  /// In en, this message translates to:
  /// **'Distance'**
  String get fareDistance;

  /// No description provided for @fareTime.
  ///
  /// In en, this message translates to:
  /// **'Time'**
  String get fareTime;

  /// No description provided for @fareMinimum.
  ///
  /// In en, this message translates to:
  /// **'Minimum fare top-up'**
  String get fareMinimum;

  /// No description provided for @fareSurge.
  ///
  /// In en, this message translates to:
  /// **'Peak hours ({x}x)'**
  String fareSurge(Object x);

  /// No description provided for @fareWaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting'**
  String get fareWaiting;

  /// No description provided for @fareBooking.
  ///
  /// In en, this message translates to:
  /// **'Booking fee'**
  String get fareBooking;

  /// No description provided for @fareDiscount.
  ///
  /// In en, this message translates to:
  /// **'Discount {code}'**
  String fareDiscount(Object code);

  /// No description provided for @fareTax.
  ///
  /// In en, this message translates to:
  /// **'Tax ({percent}%)'**
  String fareTax(Object percent);

  /// No description provided for @fareDues.
  ///
  /// In en, this message translates to:
  /// **'Earlier cancellation fee'**
  String get fareDues;

  /// No description provided for @fareCredit.
  ///
  /// In en, this message translates to:
  /// **'Navuka credit'**
  String get fareCredit;

  /// No description provided for @fareRounding.
  ///
  /// In en, this message translates to:
  /// **'Rounding'**
  String get fareRounding;

  /// No description provided for @fareTotal.
  ///
  /// In en, this message translates to:
  /// **'You pay'**
  String get fareTotal;

  /// No description provided for @waitingPolicy.
  ///
  /// In en, this message translates to:
  /// **'{free} minutes of waiting are free, then {amount} a minute.'**
  String waitingPolicy(Object free, Object amount);

  /// No description provided for @cancelPolicy.
  ///
  /// In en, this message translates to:
  /// **'Cancelling is free until {minutes} minutes after a driver accepts. After that it costs {percent}% of the fare, at most {max}.'**
  String cancelPolicy(Object minutes, Object percent, Object max);

  /// No description provided for @payWith.
  ///
  /// In en, this message translates to:
  /// **'Pay with'**
  String get payWith;

  /// No description provided for @cash.
  ///
  /// In en, this message translates to:
  /// **'Cash'**
  String get cash;

  /// No description provided for @upi.
  ///
  /// In en, this message translates to:
  /// **'UPI'**
  String get upi;

  /// No description provided for @card.
  ///
  /// In en, this message translates to:
  /// **'Card'**
  String get card;

  /// No description provided for @wallet.
  ///
  /// In en, this message translates to:
  /// **'Wallet'**
  String get wallet;

  /// No description provided for @promoCode.
  ///
  /// In en, this message translates to:
  /// **'Promo code'**
  String get promoCode;

  /// No description provided for @apply.
  ///
  /// In en, this message translates to:
  /// **'Apply'**
  String get apply;

  /// No description provided for @promoApplied.
  ///
  /// In en, this message translates to:
  /// **'{code} applied'**
  String promoApplied(Object code);

  /// No description provided for @offers.
  ///
  /// In en, this message translates to:
  /// **'Offers'**
  String get offers;

  /// No description provided for @noOffers.
  ///
  /// In en, this message translates to:
  /// **'No offers for you right now.'**
  String get noOffers;

  /// No description provided for @now.
  ///
  /// In en, this message translates to:
  /// **'Now'**
  String get now;

  /// No description provided for @schedule.
  ///
  /// In en, this message translates to:
  /// **'Schedule'**
  String get schedule;

  /// No description provided for @scheduledFor.
  ///
  /// In en, this message translates to:
  /// **'For {time}'**
  String scheduledFor(Object time);

  /// No description provided for @scheduleRule.
  ///
  /// In en, this message translates to:
  /// **'Choose a time from 30 minutes to 7 days ahead.'**
  String get scheduleRule;

  /// No description provided for @bookName.
  ///
  /// In en, this message translates to:
  /// **'Book {name}, {fare}'**
  String bookName(Object name, Object fare);

  /// No description provided for @scheduleName.
  ///
  /// In en, this message translates to:
  /// **'Schedule {name}, {fare}'**
  String scheduleName(Object name, Object fare);

  /// No description provided for @fareExpired.
  ///
  /// In en, this message translates to:
  /// **'These fares have expired.'**
  String get fareExpired;

  /// No description provided for @refreshFares.
  ///
  /// In en, this message translates to:
  /// **'Refresh fares'**
  String get refreshFares;

  /// No description provided for @parcelTitle.
  ///
  /// In en, this message translates to:
  /// **'Who receives the parcel?'**
  String get parcelTitle;

  /// No description provided for @recipientName.
  ///
  /// In en, this message translates to:
  /// **'Recipient name'**
  String get recipientName;

  /// No description provided for @recipientPhone.
  ///
  /// In en, this message translates to:
  /// **'Recipient phone'**
  String get recipientPhone;

  /// No description provided for @parcelWhat.
  ///
  /// In en, this message translates to:
  /// **'What is in it?'**
  String get parcelWhat;

  /// No description provided for @parcelRule.
  ///
  /// In en, this message translates to:
  /// **'Do not send cash, medicine, liquids, animals or anything dangerous.'**
  String get parcelRule;

  /// No description provided for @stRequested.
  ///
  /// In en, this message translates to:
  /// **'Ride scheduled'**
  String get stRequested;

  /// No description provided for @stSearching.
  ///
  /// In en, this message translates to:
  /// **'Finding a driver'**
  String get stSearching;

  /// No description provided for @stAssigned.
  ///
  /// In en, this message translates to:
  /// **'Driver assigned'**
  String get stAssigned;

  /// No description provided for @stApproaching.
  ///
  /// In en, this message translates to:
  /// **'Your driver is on the way'**
  String get stApproaching;

  /// No description provided for @stArrived.
  ///
  /// In en, this message translates to:
  /// **'Your driver is here'**
  String get stArrived;

  /// No description provided for @stVerified.
  ///
  /// In en, this message translates to:
  /// **'Code checked'**
  String get stVerified;

  /// No description provided for @stStarted.
  ///
  /// In en, this message translates to:
  /// **'On the way'**
  String get stStarted;

  /// No description provided for @stCompleted.
  ///
  /// In en, this message translates to:
  /// **'You have arrived'**
  String get stCompleted;

  /// No description provided for @stPaymentDue.
  ///
  /// In en, this message translates to:
  /// **'Payment due'**
  String get stPaymentDue;

  /// No description provided for @stPaid.
  ///
  /// In en, this message translates to:
  /// **'Paid'**
  String get stPaid;

  /// No description provided for @stCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get stCancelled;

  /// No description provided for @stDisputed.
  ///
  /// In en, this message translates to:
  /// **'Under review'**
  String get stDisputed;

  /// No description provided for @stRefunded.
  ///
  /// In en, this message translates to:
  /// **'Refunded'**
  String get stRefunded;

  /// No description provided for @searchingBody.
  ///
  /// In en, this message translates to:
  /// **'We ask the nearest drivers first and widen the search if they are busy.'**
  String get searchingBody;

  /// No description provided for @scheduledBody.
  ///
  /// In en, this message translates to:
  /// **'We start looking for a driver 15 minutes before your pickup time.'**
  String get scheduledBody;

  /// No description provided for @etaPickup.
  ///
  /// In en, this message translates to:
  /// **'Arrives in about {n} min'**
  String etaPickup(Object n);

  /// No description provided for @etaDropoff.
  ///
  /// In en, this message translates to:
  /// **'About {n} min to go'**
  String etaDropoff(Object n);

  /// No description provided for @simulatedPosition.
  ///
  /// In en, this message translates to:
  /// **'Simulated position'**
  String get simulatedPosition;

  /// No description provided for @yourCode.
  ///
  /// In en, this message translates to:
  /// **'Your trip code'**
  String get yourCode;

  /// No description provided for @codeAdvice.
  ///
  /// In en, this message translates to:
  /// **'Tell the driver only after you check the plate and get in.'**
  String get codeAdvice;

  /// No description provided for @message.
  ///
  /// In en, this message translates to:
  /// **'Message'**
  String get message;

  /// No description provided for @messages.
  ///
  /// In en, this message translates to:
  /// **'Messages'**
  String get messages;

  /// No description provided for @typeMessage.
  ///
  /// In en, this message translates to:
  /// **'Write a message'**
  String get typeMessage;

  /// No description provided for @send.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get send;

  /// No description provided for @noMessages.
  ///
  /// In en, this message translates to:
  /// **'No messages yet. Your phone number stays private.'**
  String get noMessages;

  /// No description provided for @shareTrip.
  ///
  /// In en, this message translates to:
  /// **'Share trip'**
  String get shareTrip;

  /// No description provided for @linkCopied.
  ///
  /// In en, this message translates to:
  /// **'Link copied. Paste it in a message to someone you trust. It works until an hour after the trip.'**
  String get linkCopied;

  /// No description provided for @safety.
  ///
  /// In en, this message translates to:
  /// **'Safety'**
  String get safety;

  /// No description provided for @sosTitle.
  ///
  /// In en, this message translates to:
  /// **'Emergency help'**
  String get sosTitle;

  /// No description provided for @sosWhat.
  ///
  /// In en, this message translates to:
  /// **'Navuka cannot call the police or an ambulance for you. In danger, call {number} yourself first.'**
  String sosWhat(Object number);

  /// No description provided for @callNumber.
  ///
  /// In en, this message translates to:
  /// **'Call {number}'**
  String callNumber(Object number);

  /// No description provided for @sosAlert.
  ///
  /// In en, this message translates to:
  /// **'Alert Navuka support'**
  String get sosAlert;

  /// No description provided for @sosSent.
  ///
  /// In en, this message translates to:
  /// **'Navuka support can see your alert. No emergency service was contacted.'**
  String get sosSent;

  /// No description provided for @sosContacts.
  ///
  /// In en, this message translates to:
  /// **'Messages sent to your emergency contacts: {n}.'**
  String sosContacts(Object n);

  /// No description provided for @sosContactsDemo.
  ///
  /// In en, this message translates to:
  /// **'Demonstration: messages to {n} emergency contacts were simulated, not sent.'**
  String sosContactsDemo(Object n);

  /// No description provided for @reportProblem.
  ///
  /// In en, this message translates to:
  /// **'Report a problem'**
  String get reportProblem;

  /// No description provided for @reportWhat.
  ///
  /// In en, this message translates to:
  /// **'What happened?'**
  String get reportWhat;

  /// No description provided for @reportSent.
  ///
  /// In en, this message translates to:
  /// **'Report sent to Navuka support.'**
  String get reportSent;

  /// No description provided for @blockDriver.
  ///
  /// In en, this message translates to:
  /// **'Block this driver'**
  String get blockDriver;

  /// No description provided for @blockedDone.
  ///
  /// In en, this message translates to:
  /// **'You will not be matched with this driver again.'**
  String get blockedDone;

  /// No description provided for @cancelRide.
  ///
  /// In en, this message translates to:
  /// **'Cancel ride'**
  String get cancelRide;

  /// No description provided for @cancelFree.
  ///
  /// In en, this message translates to:
  /// **'Cancelling is free now.'**
  String get cancelFree;

  /// No description provided for @cancelFee.
  ///
  /// In en, this message translates to:
  /// **'Cancelling now costs {amount}. We add it to your next fare, and it goes to the driver.'**
  String cancelFee(Object amount);

  /// No description provided for @keepRide.
  ///
  /// In en, this message translates to:
  /// **'Keep ride'**
  String get keepRide;

  /// No description provided for @reasonPlans.
  ///
  /// In en, this message translates to:
  /// **'My plans changed'**
  String get reasonPlans;

  /// No description provided for @reasonWait.
  ///
  /// In en, this message translates to:
  /// **'The wait is too long'**
  String get reasonWait;

  /// No description provided for @reasonMistake.
  ///
  /// In en, this message translates to:
  /// **'I booked by mistake'**
  String get reasonMistake;

  /// No description provided for @reasonDriver.
  ///
  /// In en, this message translates to:
  /// **'The driver asked me to'**
  String get reasonDriver;

  /// No description provided for @noDriverFound.
  ///
  /// In en, this message translates to:
  /// **'No driver was free nearby. You have not been charged.'**
  String get noDriverFound;

  /// No description provided for @bookAgain.
  ///
  /// In en, this message translates to:
  /// **'Book again'**
  String get bookAgain;

  /// No description provided for @payCashBody.
  ///
  /// In en, this message translates to:
  /// **'Pay {amount} to the driver in cash. The driver confirms it.'**
  String payCashBody(Object amount);

  /// No description provided for @payNow.
  ///
  /// In en, this message translates to:
  /// **'Pay {amount}'**
  String payNow(Object amount);

  /// No description provided for @payFailed.
  ///
  /// In en, this message translates to:
  /// **'The last payment did not go through. You were not charged.'**
  String get payFailed;

  /// No description provided for @switchCash.
  ///
  /// In en, this message translates to:
  /// **'Pay in cash instead'**
  String get switchCash;

  /// No description provided for @gatewayTitle.
  ///
  /// In en, this message translates to:
  /// **'Simulated payment'**
  String get gatewayTitle;

  /// No description provided for @gatewayBody.
  ///
  /// In en, this message translates to:
  /// **'No money moves. Choose what the bank should answer.'**
  String get gatewayBody;

  /// No description provided for @gatewayApprove.
  ///
  /// In en, this message translates to:
  /// **'Approve payment'**
  String get gatewayApprove;

  /// No description provided for @gatewayDecline.
  ///
  /// In en, this message translates to:
  /// **'Decline payment'**
  String get gatewayDecline;

  /// No description provided for @paidWith.
  ///
  /// In en, this message translates to:
  /// **'Paid with {method}'**
  String paidWith(Object method);

  /// No description provided for @rateDriver.
  ///
  /// In en, this message translates to:
  /// **'How was your ride with {name}?'**
  String rateDriver(Object name);

  /// No description provided for @ratePassenger.
  ///
  /// In en, this message translates to:
  /// **'How was your passenger?'**
  String get ratePassenger;

  /// No description provided for @starsN.
  ///
  /// In en, this message translates to:
  /// **'{n} of 5 stars'**
  String starsN(Object n);

  /// No description provided for @reviewOptional.
  ///
  /// In en, this message translates to:
  /// **'Anything to add? (optional)'**
  String get reviewOptional;

  /// No description provided for @submitRating.
  ///
  /// In en, this message translates to:
  /// **'Send rating'**
  String get submitRating;

  /// No description provided for @ratingThanks.
  ///
  /// In en, this message translates to:
  /// **'Thank you. Your rating is saved.'**
  String get ratingThanks;

  /// No description provided for @receipt.
  ///
  /// In en, this message translates to:
  /// **'Receipt'**
  String get receipt;

  /// No description provided for @rideCode.
  ///
  /// In en, this message translates to:
  /// **'Ride {code}'**
  String rideCode(Object code);

  /// No description provided for @problemFare.
  ///
  /// In en, this message translates to:
  /// **'Question this fare'**
  String get problemFare;

  /// No description provided for @disputeBody.
  ///
  /// In en, this message translates to:
  /// **'Tell us what is wrong. We read it and answer here.'**
  String get disputeBody;

  /// No description provided for @disputeSent.
  ///
  /// In en, this message translates to:
  /// **'Sent. The ride is under review.'**
  String get disputeSent;

  /// No description provided for @tabUpcoming.
  ///
  /// In en, this message translates to:
  /// **'Upcoming'**
  String get tabUpcoming;

  /// No description provided for @tabActive.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get tabActive;

  /// No description provided for @tabCompleted.
  ///
  /// In en, this message translates to:
  /// **'Completed'**
  String get tabCompleted;

  /// No description provided for @tabCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get tabCancelled;

  /// No description provided for @noTripsUpcoming.
  ///
  /// In en, this message translates to:
  /// **'No scheduled rides.'**
  String get noTripsUpcoming;

  /// No description provided for @noTripsActive.
  ///
  /// In en, this message translates to:
  /// **'No ride under way.'**
  String get noTripsActive;

  /// No description provided for @noTripsCompleted.
  ///
  /// In en, this message translates to:
  /// **'Your finished rides appear here.'**
  String get noTripsCompleted;

  /// No description provided for @noTripsCancelled.
  ///
  /// In en, this message translates to:
  /// **'No cancelled rides.'**
  String get noTripsCancelled;

  /// No description provided for @loadMore.
  ///
  /// In en, this message translates to:
  /// **'Show more'**
  String get loadMore;

  /// No description provided for @language.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get language;

  /// No description provided for @payments.
  ///
  /// In en, this message translates to:
  /// **'Payments'**
  String get payments;

  /// No description provided for @noPayments.
  ///
  /// In en, this message translates to:
  /// **'No payments yet.'**
  String get noPayments;

  /// No description provided for @creditBalance.
  ///
  /// In en, this message translates to:
  /// **'Navuka credit: {amount}. It is used on your next ride.'**
  String creditBalance(Object amount);

  /// No description provided for @emergencyContacts.
  ///
  /// In en, this message translates to:
  /// **'Emergency contacts'**
  String get emergencyContacts;

  /// No description provided for @contactsBody.
  ///
  /// In en, this message translates to:
  /// **'We message these people when you raise an SOS. Add up to three.'**
  String get contactsBody;

  /// No description provided for @notifications.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get notifications;

  /// No description provided for @noNotifications.
  ///
  /// In en, this message translates to:
  /// **'Nothing new.'**
  String get noNotifications;

  /// No description provided for @notificationSettings.
  ///
  /// In en, this message translates to:
  /// **'Notification settings'**
  String get notificationSettings;

  /// No description provided for @prefPush.
  ///
  /// In en, this message translates to:
  /// **'Push notifications'**
  String get prefPush;

  /// No description provided for @prefSms.
  ///
  /// In en, this message translates to:
  /// **'Text messages'**
  String get prefSms;

  /// No description provided for @prefEmail.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get prefEmail;

  /// No description provided for @prefMarketing.
  ///
  /// In en, this message translates to:
  /// **'Offers and news'**
  String get prefMarketing;

  /// No description provided for @help.
  ///
  /// In en, this message translates to:
  /// **'Help'**
  String get help;

  /// No description provided for @helpBody.
  ///
  /// In en, this message translates to:
  /// **'Ask a question or make a complaint. We answer here.'**
  String get helpBody;

  /// No description provided for @subject.
  ///
  /// In en, this message translates to:
  /// **'Subject'**
  String get subject;

  /// No description provided for @details.
  ///
  /// In en, this message translates to:
  /// **'Details'**
  String get details;

  /// No description provided for @sendRequest.
  ///
  /// In en, this message translates to:
  /// **'Send request'**
  String get sendRequest;

  /// No description provided for @requestSent.
  ///
  /// In en, this message translates to:
  /// **'Sent. We answer here.'**
  String get requestSent;

  /// No description provided for @question.
  ///
  /// In en, this message translates to:
  /// **'Question'**
  String get question;

  /// No description provided for @complaint.
  ///
  /// In en, this message translates to:
  /// **'Complaint'**
  String get complaint;

  /// No description provided for @answered.
  ///
  /// In en, this message translates to:
  /// **'Answered'**
  String get answered;

  /// No description provided for @waitingAnswer.
  ///
  /// In en, this message translates to:
  /// **'Waiting for an answer'**
  String get waitingAnswer;

  /// No description provided for @blockedDrivers.
  ///
  /// In en, this message translates to:
  /// **'Blocked drivers'**
  String get blockedDrivers;

  /// No description provided for @noBlocked.
  ///
  /// In en, this message translates to:
  /// **'You have not blocked anyone.'**
  String get noBlocked;

  /// No description provided for @unblock.
  ///
  /// In en, this message translates to:
  /// **'Unblock'**
  String get unblock;

  /// No description provided for @addPlace.
  ///
  /// In en, this message translates to:
  /// **'Add a place'**
  String get addPlace;

  /// No description provided for @placeLabel.
  ///
  /// In en, this message translates to:
  /// **'Name, such as Home or Work'**
  String get placeLabel;

  /// No description provided for @noSaved.
  ///
  /// In en, this message translates to:
  /// **'Save places you go to often.'**
  String get noSaved;

  /// No description provided for @deleteAccount.
  ///
  /// In en, this message translates to:
  /// **'Delete account'**
  String get deleteAccount;

  /// No description provided for @deleteBody.
  ///
  /// In en, this message translates to:
  /// **'This removes your name, contact details and saved places for good. Ride and payment records stay without your name, as the law requires.'**
  String get deleteBody;

  /// No description provided for @ntRideConfirmed.
  ///
  /// In en, this message translates to:
  /// **'Your ride {code} is booked.'**
  String ntRideConfirmed(Object code);

  /// No description provided for @ntDriverAssigned.
  ///
  /// In en, this message translates to:
  /// **'A driver accepted your ride.'**
  String get ntDriverAssigned;

  /// No description provided for @ntDriverArrived.
  ///
  /// In en, this message translates to:
  /// **'Your driver is at the pickup point.'**
  String get ntDriverArrived;

  /// No description provided for @ntRideStarted.
  ///
  /// In en, this message translates to:
  /// **'Your trip has started.'**
  String get ntRideStarted;

  /// No description provided for @ntRideCompleted.
  ///
  /// In en, this message translates to:
  /// **'Your trip is complete. The fare is {amount}.'**
  String ntRideCompleted(Object amount);

  /// No description provided for @ntRideCancelled.
  ///
  /// In en, this message translates to:
  /// **'Ride {code} was cancelled.'**
  String ntRideCancelled(Object code);

  /// No description provided for @ntReassigning.
  ///
  /// In en, this message translates to:
  /// **'Your driver could not come. We are finding another.'**
  String get ntReassigning;

  /// No description provided for @ntPayment.
  ///
  /// In en, this message translates to:
  /// **'Payment of {amount} received.'**
  String ntPayment(Object amount);

  /// No description provided for @ntRefund.
  ///
  /// In en, this message translates to:
  /// **'{amount} was refunded.'**
  String ntRefund(Object amount);

  /// No description provided for @ntDriverApproved.
  ///
  /// In en, this message translates to:
  /// **'You are approved. You can go online.'**
  String get ntDriverApproved;

  /// No description provided for @ntDriverRejected.
  ///
  /// In en, this message translates to:
  /// **'Your application needs changes: {note}'**
  String ntDriverRejected(Object note);

  /// No description provided for @ntDriverSuspended.
  ///
  /// In en, this message translates to:
  /// **'Your account is suspended: {note}'**
  String ntDriverSuspended(Object note);

  /// No description provided for @ntDocRejected.
  ///
  /// In en, this message translates to:
  /// **'A document needs changes: {note}'**
  String ntDocRejected(Object note);

  /// No description provided for @ntDocExpiring.
  ///
  /// In en, this message translates to:
  /// **'A document expires on {date}. Upload a new one.'**
  String ntDocExpiring(Object date);

  /// No description provided for @ntDispute.
  ///
  /// In en, this message translates to:
  /// **'Your fare question was answered: {note}'**
  String ntDispute(Object note);

  /// No description provided for @ntPayoutPaid.
  ///
  /// In en, this message translates to:
  /// **'Your withdrawal of {amount} is paid.'**
  String ntPayoutPaid(Object amount);

  /// No description provided for @ntPayoutRejected.
  ///
  /// In en, this message translates to:
  /// **'Your withdrawal of {amount} was declined. The money is back in your balance.'**
  String ntPayoutRejected(Object amount);

  /// No description provided for @drRegisterTitle.
  ///
  /// In en, this message translates to:
  /// **'Tell us about you and your vehicle'**
  String get drRegisterTitle;

  /// No description provided for @city.
  ///
  /// In en, this message translates to:
  /// **'City'**
  String get city;

  /// No description provided for @plate.
  ///
  /// In en, this message translates to:
  /// **'Registration number'**
  String get plate;

  /// No description provided for @make.
  ///
  /// In en, this message translates to:
  /// **'Make'**
  String get make;

  /// No description provided for @model.
  ///
  /// In en, this message translates to:
  /// **'Model'**
  String get model;

  /// No description provided for @colour.
  ///
  /// In en, this message translates to:
  /// **'Colour'**
  String get colour;

  /// No description provided for @electricVehicle.
  ///
  /// In en, this message translates to:
  /// **'Electric vehicle'**
  String get electricVehicle;

  /// No description provided for @useVehicleFor.
  ///
  /// In en, this message translates to:
  /// **'Use it for'**
  String get useVehicleFor;

  /// No description provided for @permitUntil.
  ///
  /// In en, this message translates to:
  /// **'Permit valid until'**
  String get permitUntil;

  /// No description provided for @chooseDate.
  ///
  /// In en, this message translates to:
  /// **'Choose a date'**
  String get chooseDate;

  /// No description provided for @required.
  ///
  /// In en, this message translates to:
  /// **'Fill this in'**
  String get required;

  /// No description provided for @chooseOne.
  ///
  /// In en, this message translates to:
  /// **'Choose at least one'**
  String get chooseOne;

  /// No description provided for @saveContinue.
  ///
  /// In en, this message translates to:
  /// **'Save and continue'**
  String get saveContinue;

  /// No description provided for @documents.
  ///
  /// In en, this message translates to:
  /// **'Documents'**
  String get documents;

  /// No description provided for @documentsBody.
  ///
  /// In en, this message translates to:
  /// **'Upload each document as a clear photo or PDF, up to 5 MB. We review them before you can drive.'**
  String get documentsBody;

  /// No description provided for @upload.
  ///
  /// In en, this message translates to:
  /// **'Upload'**
  String get upload;

  /// No description provided for @replace.
  ///
  /// In en, this message translates to:
  /// **'Replace'**
  String get replace;

  /// No description provided for @docNumber.
  ///
  /// In en, this message translates to:
  /// **'Document number'**
  String get docNumber;

  /// No description provided for @docNumberHint.
  ///
  /// In en, this message translates to:
  /// **'We keep only the last four characters.'**
  String get docNumberHint;

  /// No description provided for @expiresOn.
  ///
  /// In en, this message translates to:
  /// **'Valid until'**
  String get expiresOn;

  /// No description provided for @chooseFile.
  ///
  /// In en, this message translates to:
  /// **'Choose file'**
  String get chooseFile;

  /// No description provided for @docMissing.
  ///
  /// In en, this message translates to:
  /// **'Not uploaded'**
  String get docMissing;

  /// No description provided for @docPending.
  ///
  /// In en, this message translates to:
  /// **'Waiting for review'**
  String get docPending;

  /// No description provided for @docApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get docApproved;

  /// No description provided for @docRejected.
  ///
  /// In en, this message translates to:
  /// **'Needs changes: {note}'**
  String docRejected(Object note);

  /// No description provided for @optional.
  ///
  /// In en, this message translates to:
  /// **'Optional'**
  String get optional;

  /// No description provided for @vsPending.
  ///
  /// In en, this message translates to:
  /// **'We are reviewing your application'**
  String get vsPending;

  /// No description provided for @vsPendingBody.
  ///
  /// In en, this message translates to:
  /// **'You can go online as soon as it is approved. We tell you here.'**
  String get vsPendingBody;

  /// No description provided for @vsIncomplete.
  ///
  /// In en, this message translates to:
  /// **'Finish your documents'**
  String get vsIncomplete;

  /// No description provided for @vsRejected.
  ///
  /// In en, this message translates to:
  /// **'Your application needs changes'**
  String get vsRejected;

  /// No description provided for @vsSuspended.
  ///
  /// In en, this message translates to:
  /// **'Your account is suspended'**
  String get vsSuspended;

  /// No description provided for @vsExpired.
  ///
  /// In en, this message translates to:
  /// **'A document or permit needs renewal'**
  String get vsExpired;

  /// No description provided for @openDocuments.
  ///
  /// In en, this message translates to:
  /// **'Open documents'**
  String get openDocuments;

  /// No description provided for @goOnline.
  ///
  /// In en, this message translates to:
  /// **'Go online'**
  String get goOnline;

  /// No description provided for @goOffline.
  ///
  /// In en, this message translates to:
  /// **'Go offline'**
  String get goOffline;

  /// No description provided for @youAreOnline.
  ///
  /// In en, this message translates to:
  /// **'You are online'**
  String get youAreOnline;

  /// No description provided for @youAreOffline.
  ///
  /// In en, this message translates to:
  /// **'You are offline'**
  String get youAreOffline;

  /// No description provided for @waitingRequests.
  ///
  /// In en, this message translates to:
  /// **'Requests near you appear here.'**
  String get waitingRequests;

  /// No description provided for @offlineBody.
  ///
  /// In en, this message translates to:
  /// **'Go online to receive requests. We use your location only while you are online.'**
  String get offlineBody;

  /// No description provided for @demoGps.
  ///
  /// In en, this message translates to:
  /// **'Demonstration: the app moves your position along the route for you.'**
  String get demoGps;

  /// No description provided for @newRequest.
  ///
  /// In en, this message translates to:
  /// **'New {category} request'**
  String newRequest(Object category);

  /// No description provided for @youEarn.
  ///
  /// In en, this message translates to:
  /// **'You earn {amount}'**
  String youEarn(Object amount);

  /// No description provided for @pickupAway.
  ///
  /// In en, this message translates to:
  /// **'{km} km to pickup, about {n} min'**
  String pickupAway(Object km, Object n);

  /// No description provided for @tripLength.
  ///
  /// In en, this message translates to:
  /// **'{km} km trip'**
  String tripLength(Object km);

  /// No description provided for @secondsLeft.
  ///
  /// In en, this message translates to:
  /// **'{n} seconds left'**
  String secondsLeft(Object n);

  /// No description provided for @accept.
  ///
  /// In en, this message translates to:
  /// **'Accept'**
  String get accept;

  /// No description provided for @decline.
  ///
  /// In en, this message translates to:
  /// **'Decline'**
  String get decline;

  /// No description provided for @goToPickup.
  ///
  /// In en, this message translates to:
  /// **'Go to pickup'**
  String get goToPickup;

  /// No description provided for @waitPassenger.
  ///
  /// In en, this message translates to:
  /// **'Wait for the passenger'**
  String get waitPassenger;

  /// No description provided for @startTripTitle.
  ///
  /// In en, this message translates to:
  /// **'Code is right. Start the trip.'**
  String get startTripTitle;

  /// No description provided for @goToDestination.
  ///
  /// In en, this message translates to:
  /// **'Go to the destination'**
  String get goToDestination;

  /// No description provided for @navigate.
  ///
  /// In en, this message translates to:
  /// **'Navigate'**
  String get navigate;

  /// No description provided for @arrived.
  ///
  /// In en, this message translates to:
  /// **'I have arrived'**
  String get arrived;

  /// No description provided for @askCode.
  ///
  /// In en, this message translates to:
  /// **'Ask the passenger for their 4-digit code'**
  String get askCode;

  /// No description provided for @checkCode.
  ///
  /// In en, this message translates to:
  /// **'Check code'**
  String get checkCode;

  /// No description provided for @startTrip.
  ///
  /// In en, this message translates to:
  /// **'Start trip'**
  String get startTrip;

  /// No description provided for @completeTrip.
  ///
  /// In en, this message translates to:
  /// **'Complete trip'**
  String get completeTrip;

  /// No description provided for @collectCash.
  ///
  /// In en, this message translates to:
  /// **'Collect {amount} in cash'**
  String collectCash(Object amount);

  /// No description provided for @cashReceived.
  ///
  /// In en, this message translates to:
  /// **'Cash received'**
  String get cashReceived;

  /// No description provided for @passengerPaysApp.
  ///
  /// In en, this message translates to:
  /// **'The passenger pays in the app. You can take the next ride.'**
  String get passengerPaysApp;

  /// No description provided for @giveUpRide.
  ///
  /// In en, this message translates to:
  /// **'I cannot do this ride'**
  String get giveUpRide;

  /// No description provided for @giveUpBody.
  ///
  /// In en, this message translates to:
  /// **'We look for another driver. Choose a reason.'**
  String get giveUpBody;

  /// No description provided for @rsVehicle.
  ///
  /// In en, this message translates to:
  /// **'Vehicle problem'**
  String get rsVehicle;

  /// No description provided for @rsReach.
  ///
  /// In en, this message translates to:
  /// **'I cannot reach the pickup'**
  String get rsReach;

  /// No description provided for @rsPersonal.
  ///
  /// In en, this message translates to:
  /// **'Personal emergency'**
  String get rsPersonal;

  /// No description provided for @rsNoShow.
  ///
  /// In en, this message translates to:
  /// **'Passenger did not come'**
  String get rsNoShow;

  /// No description provided for @rsOther.
  ///
  /// In en, this message translates to:
  /// **'Another reason'**
  String get rsOther;

  /// No description provided for @rideLost.
  ///
  /// In en, this message translates to:
  /// **'This ride was cancelled.'**
  String get rideLost;

  /// No description provided for @today.
  ///
  /// In en, this message translates to:
  /// **'Today'**
  String get today;

  /// No description provided for @thisWeek.
  ///
  /// In en, this message translates to:
  /// **'This week'**
  String get thisWeek;

  /// No description provided for @thisMonth.
  ///
  /// In en, this message translates to:
  /// **'This month'**
  String get thisMonth;

  /// No description provided for @tripsTodayN.
  ///
  /// In en, this message translates to:
  /// **'Trips today: {n}'**
  String tripsTodayN(Object n);

  /// No description provided for @balance.
  ///
  /// In en, this message translates to:
  /// **'Balance'**
  String get balance;

  /// No description provided for @balanceBody.
  ///
  /// In en, this message translates to:
  /// **'Your share of fares, less cash you collected.'**
  String get balanceBody;

  /// No description provided for @withdraw.
  ///
  /// In en, this message translates to:
  /// **'Withdraw {amount}'**
  String withdraw(Object amount);

  /// No description provided for @withdrawOpen.
  ///
  /// In en, this message translates to:
  /// **'{amount} is on its way. Finance is reviewing it.'**
  String withdrawOpen(Object amount);

  /// No description provided for @withdrawDemo.
  ///
  /// In en, this message translates to:
  /// **'Demonstration: withdrawals are simulated. No money moves.'**
  String get withdrawDemo;

  /// No description provided for @linkAccount.
  ///
  /// In en, this message translates to:
  /// **'Link a simulated bank account'**
  String get linkAccount;

  /// No description provided for @last7Days.
  ///
  /// In en, this message translates to:
  /// **'Last 7 days'**
  String get last7Days;

  /// No description provided for @transactions.
  ///
  /// In en, this message translates to:
  /// **'Transactions'**
  String get transactions;

  /// No description provided for @noTransactions.
  ///
  /// In en, this message translates to:
  /// **'Your earnings appear here after your first trip.'**
  String get noTransactions;

  /// No description provided for @kFare.
  ///
  /// In en, this message translates to:
  /// **'Fare'**
  String get kFare;

  /// No description provided for @kCommission.
  ///
  /// In en, this message translates to:
  /// **'Commission'**
  String get kCommission;

  /// No description provided for @kCash.
  ///
  /// In en, this message translates to:
  /// **'Cash you collected'**
  String get kCash;

  /// No description provided for @kCancelFee.
  ///
  /// In en, this message translates to:
  /// **'Cancellation fee'**
  String get kCancelFee;

  /// No description provided for @kBonus.
  ///
  /// In en, this message translates to:
  /// **'Bonus'**
  String get kBonus;

  /// No description provided for @kSubscription.
  ///
  /// In en, this message translates to:
  /// **'Subscription'**
  String get kSubscription;

  /// No description provided for @kPayout.
  ///
  /// In en, this message translates to:
  /// **'Withdrawal'**
  String get kPayout;

  /// No description provided for @kAdjustment.
  ///
  /// In en, this message translates to:
  /// **'Adjustment'**
  String get kAdjustment;

  /// No description provided for @noTrips.
  ///
  /// In en, this message translates to:
  /// **'No trips yet.'**
  String get noTrips;

  /// No description provided for @vehicle.
  ///
  /// In en, this message translates to:
  /// **'Vehicle'**
  String get vehicle;

  /// No description provided for @editDetails.
  ///
  /// In en, this message translates to:
  /// **'Change details'**
  String get editDetails;

  /// No description provided for @editWarning.
  ///
  /// In en, this message translates to:
  /// **'Changing your details takes you offline until we approve them again.'**
  String get editWarning;

  /// No description provided for @reportIncident.
  ///
  /// In en, this message translates to:
  /// **'Report an incident'**
  String get reportIncident;

  /// No description provided for @forPassenger.
  ///
  /// In en, this message translates to:
  /// **'Passenger: {name}'**
  String forPassenger(Object name);

  /// No description provided for @parcelFor.
  ///
  /// In en, this message translates to:
  /// **'Parcel for {name}: {what}'**
  String parcelFor(Object name, Object what);

  /// No description provided for @newDriver.
  ///
  /// In en, this message translates to:
  /// **'New driver'**
  String get newDriver;

  /// No description provided for @nearbyVehicles.
  ///
  /// In en, this message translates to:
  /// **'Vehicles near you: {n}'**
  String nearbyVehicles(Object n);

  /// No description provided for @mapLabel.
  ///
  /// In en, this message translates to:
  /// **'Map'**
  String get mapLabel;

  /// No description provided for @useOffer.
  ///
  /// In en, this message translates to:
  /// **'Use {code}'**
  String useOffer(Object code);
}

class _StringsDelegate extends LocalizationsDelegate<Strings> {
  const _StringsDelegate();

  @override
  Future<Strings> load(Locale locale) {
    return SynchronousFuture<Strings>(lookupStrings(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>['en', 'hi'].contains(locale.languageCode);

  @override
  bool shouldReload(_StringsDelegate old) => false;
}

Strings lookupStrings(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return StringsEn();
    case 'hi':
      return StringsHi();
  }

  throw FlutterError(
    'Strings.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
