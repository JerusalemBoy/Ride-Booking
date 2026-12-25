import 'package:flutter/widgets.dart';
import 'package:intl/intl.dart';
import '../l10n/strings.dart';
import 'api.dart';
import 'models.dart';

extension Texts on BuildContext {
  Strings get t => Strings.of(this);
  String get _locale => Localizations.localeOf(this).toString();

  String money(num minor, String currency) {
    final digits = minor % 100 == 0 ? 0 : 2;
    return NumberFormat.simpleCurrency(locale: _locale == 'en' ? 'en_IN' : _locale, name: currency, decimalDigits: digits).format(minor / 100);
  }

  String dateTime(DateTime d) => DateFormat.MMMd(_locale).add_jm().format(d.toLocal());
  String date(DateTime d) => DateFormat.yMMMd(_locale).format(d);
  String weekday(DateTime d) => DateFormat.E(_locale).format(d);

  /// What to tell the person when a call fails. The server's own messages are already written for people.
  String problem(Object e) => e is ApiException ? (e.offline ? t.offline : e.message.isEmpty ? t.unexpected : e.message) : t.unexpected;

  String method(String m) => switch (m) { 'cash' => t.cash, 'upi' => t.upi, 'card' => t.card, _ => t.wallet };

  String fareLine(FareLine l) => switch (l.kind) {
    'base' => t.fareBase,
    'distance' => t.fareDistance,
    'time' => t.fareTime,
    'minimum' => t.fareMinimum,
    'surge' => t.fareSurge(l.note!),
    'waiting' => t.fareWaiting,
    'booking' => t.fareBooking,
    'discount' => t.fareDiscount(l.note ?? ''),
    'tax' => t.fareTax(l.note!),
    'dues' => t.fareDues,
    'credit' => t.fareCredit,
    _ => t.fareRounding,
  };

  String rideStatus(String s) => switch (s) {
    'requested' => t.stRequested,
    'searching' => t.stSearching,
    'driver_assigned' => t.stAssigned,
    'driver_approaching' => t.stApproaching,
    'driver_arrived' => t.stArrived,
    'otp_verified' => t.stVerified,
    'ride_started' || 'in_progress' => t.stStarted,
    'completed' => t.stCompleted,
    'payment_pending' => t.stPaymentDue,
    'payment_completed' => t.stPaid,
    'cancelled' => t.stCancelled,
    'disputed' => t.stDisputed,
    _ => t.stRefunded,
  };

  String notification(Json n) {
    final p = n['params'] as Json;
    String amount() => money((p['amount_minor'] ?? 0) as num, (p['currency'] ?? 'INR') as String);
    final note = '${p['note'] ?? ''}';
    return switch (n['type']) {
      'ride_confirmed' => t.ntRideConfirmed('${p['code']}'),
      'driver_assigned' => t.ntDriverAssigned,
      'driver_arrived' => t.ntDriverArrived,
      'ride_started' => t.ntRideStarted,
      'ride_completed' => t.ntRideCompleted(amount()),
      'ride_cancelled' => t.ntRideCancelled('${p['code']}'),
      'driver_reassigning' => t.ntReassigning,
      'no_driver_found' => t.noDriverFound,
      'payment_received' => t.ntPayment(amount()),
      'refund_issued' => t.ntRefund(amount()),
      'driver_approved' => t.ntDriverApproved,
      'driver_rejected' => t.ntDriverRejected(note),
      'driver_suspended' => t.ntDriverSuspended(note),
      'document_rejected' => t.ntDocRejected(note),
      'document_expiring' => t.ntDocExpiring(date(DateTime.parse('${p['expires_on']}'))),
      'dispute_resolved' => t.ntDispute(note),
      'payout_paid' => t.ntPayoutPaid(amount()),
      'payout_rejected' => t.ntPayoutRejected(amount()),
      _ => '${n['type']}',
    };
  }
}

int minutes(num seconds) => (seconds / 60).ceil().clamp(1, 100000);
String km(num metres) => (metres / 1000).toStringAsFixed(1);
