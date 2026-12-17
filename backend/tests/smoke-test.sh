#!/usr/bin/env bash
# Usage: start the API on http://localhost:5000 with a freshly seeded database, then run: bash tests/smoke-test.sh
# Smoke/integration test for the Gym API. Prints one line per check: PASS/FAIL code endpoint [message]
B=http://localhost:5000/api
PASS=0; FAIL=0

login() { curl -s -H 'Content-Type: application/json' -d "{\"email\":\"$1\",\"password\":\"$2\"}" $B/auth/login | sed -E 's/.*"accessToken":"([^"]+)".*/\1/'; }

# check <expected_code> <method> <path> <token|-> [json body]
check() {
  local exp=$1 method=$2 path=$3 tok=$4 body=$5
  local args=(-s -D /tmp/hdr.txt -o /tmp/resp.json -w "%{http_code}" -X "$method" -H "Content-Type: application/json")
  [ "$tok" != "-" ] && args+=(-H "Authorization: Bearer $tok")
  [ -n "$body" ] && args+=(-d "$body")
  local code; code=$(curl "${args[@]}" "$B$path")
  local msg; msg=$(grep -o '"message":"[^"]*"' /tmp/resp.json | head -1 | cut -c11-140)
  if [ "$code" = "$exp" ]; then PASS=$((PASS+1)); echo "PASS $code $method $path $msg";
  else FAIL=$((FAIL+1)); echo "FAIL $code (expected $exp) $method $path :: $(head -c 400 /tmp/resp.json)"; fi
}
json() { cat /tmp/resp.json; }
newid() { grep -i "^location:" /tmp/hdr.txt | grep -o "[0-9]*s*$" | tr -d "[:space:]"; }

ADMIN=$(login admin@ironforge.gym Admin@12345)
TRAINER=$(login marcus@ironforge.gym Trainer@12345)
OTHER_TRAINER=$(login sara@ironforge.gym Trainer@12345)
MEMBER=$(login member@ironforge.gym Member@12345)

echo "== Public"
check 200 GET "/trainers?pageSize=2&sortBy=experience&sortDirection=desc" -
check 200 GET "/trainers/1" -
check 404 GET "/trainers/999" -
check 200 GET "/membership-plans" -
check 200 GET "/programs?goal=Bulking" -
check 200 GET "/classes/schedule" -
check 200 GET "/transformations?featuredOnly=true" -
check 200 GET "/blog?pageSize=2" -
check 200 GET "/blog/5-rules-for-building-muscle-faster" -
check 404 GET "/blog/does-not-exist" -
check 200 GET "/testimonials" -
check 400 POST "/contact-messages" - '{"name":"","email":"x","message":"short"}'
check 200 POST "/contact-messages" - '{"name":"Visitor","email":"v@example.com","message":"I want to join the gym next week."}'

echo "== Authorization"
check 401 GET "/admin/dashboard" -
check 403 GET "/admin/dashboard" "$MEMBER"
check 403 GET "/members" "$TRAINER"
check 403 POST "/membership-plans" "$MEMBER" '{"name":"X","durationInMonths":1,"price":1,"features":[]}'

echo "== Admin"
check 200 GET "/admin/dashboard" "$ADMIN"; echo "   $(json | head -c 300)"
check 200 GET "/members?membershipState=Active&sortBy=name" "$ADMIN"
check 200 GET "/members/1" "$ADMIN"
check 200 GET "/members/lookup?search=a" "$ADMIN"
check 200 GET "/trainers/admin" "$ADMIN"
check 200 GET "/trainers/lookup" "$ADMIN"
check 200 GET "/subscriptions?status=Pending" "$ADMIN"
PENDING_ID=$(json | grep -o "\"items\":[{\"id\":[0-9]*" | grep -o "[0-9]*$")
check 200 POST "/subscriptions/$PENDING_ID/activate" "$ADMIN" '{}'
check 400 POST "/subscriptions/$PENDING_ID/activate" "$ADMIN" '{}'
check 200 GET "/subscriptions?expiringWithinDays=7" "$ADMIN"
check 200 GET "/payments?status=Completed&sortBy=amount&sortDirection=desc" "$ADMIN"
check 200 GET "/contact-messages?isRead=false" "$ADMIN"
check 200 GET "/blog/admin" "$ADMIN"

# CRUD: plan
check 201 POST "/membership-plans" "$ADMIN" '{"name":"Test Plan","durationInMonths":2,"price":99,"features":["A","B"],"isActive":true}'
PLAN_ID=$(newid)
check 200 PUT "/membership-plans/$PLAN_ID" "$ADMIN" '{"name":"Test Plan 2","durationInMonths":2,"price":89,"features":["A"],"isActive":false}'
check 200 GET "/membership-plans/$PLAN_ID" "$ADMIN"
check 404 GET "/membership-plans/$PLAN_ID" -
check 200 DELETE "/membership-plans/$PLAN_ID" "$ADMIN"
check 409 DELETE "/membership-plans/1" "$ADMIN"
check 400 POST "/membership-plans" "$ADMIN" '{"name":"","durationInMonths":0,"price":-1}'

# CRUD: trainer + member
check 201 POST "/trainers" "$ADMIN" '{"firstName":"New","lastName":"Coach","email":"newcoach@ironforge.gym","password":"Coach@12345","bio":"Bio","specialty":"Yoga","yearsOfExperience":3}'
NEW_TRAINER=$(newid)
check 409 POST "/trainers" "$ADMIN" '{"firstName":"New","lastName":"Coach","email":"newcoach@ironforge.gym","password":"Coach@12345","bio":"Bio","specialty":"Yoga","yearsOfExperience":3}'
check 200 PUT "/trainers/$NEW_TRAINER" "$ADMIN" '{"firstName":"New","lastName":"Coach2","bio":"Bio2","specialty":"Yoga","yearsOfExperience":4,"isActive":true}'
check 201 POST "/members" "$ADMIN" "{\"firstName\":\"Temp\",\"lastName\":\"Member\",\"email\":\"temp.member@example.com\",\"password\":\"Temp@12345\",\"assignedTrainerId\":$NEW_TRAINER,\"goal\":\"BuildMuscle\"}"
NEW_MEMBER=$(newid)
check 201 POST "/subscriptions" "$ADMIN" "{\"memberProfileId\":$NEW_MEMBER,\"membershipPlanId\":1,\"paymentMethod\":\"Cash\",\"activateNow\":true}"
SUB_ID=$(newid)
check 200 POST "/subscriptions/$SUB_ID/renew" "$ADMIN" '{"membershipPlanId":2,"paymentMethod":"CreditCard"}'
echo "   renewal: $(json | grep -o '"startDate":"[^"]*","endDate":"[^"]*","status":"[A-Za-z]*"')"
check 200 POST "/subscriptions/$SUB_ID/cancel" "$ADMIN" '{"reason":"test"}'
check 200 DELETE "/trainers/$NEW_TRAINER" "$ADMIN"
check 200 PATCH "/members/$NEW_MEMBER/status" "$ADMIN" '{"isActive":false}'
check 200 DELETE "/members/$NEW_MEMBER" "$ADMIN"

# Classes
check 400 POST "/classes" "$ADMIN" '{"title":"Clash","dayOfWeek":"Monday","startTime":"18:30:00","durationMinutes":60,"capacity":10,"trainerId":1}'
check 201 POST "/classes" "$ADMIN" '{"title":"Early Lift","dayOfWeek":"Monday","startTime":"05:30:00","durationMinutes":45,"capacity":1,"trainerId":1}'
CLASS_ID=$(newid)

echo "== Member"
check 200 GET "/members/me" "$MEMBER"
check 200 PUT "/members/me" "$MEMBER" '{"firstName":"Ahmed","lastName":"Ali","phoneNumber":"+201000000001","heightCm":178,"weightKg":82,"goal":"BuildMuscle","gender":"Male","dateOfBirth":"1995-04-12"}'
check 200 GET "/subscriptions/me" "$MEMBER"; echo "   $(json | grep -o '"remainingDays":[0-9]*,"totalDays":[0-9]*,"showRenewalAlert":[a-z]*')"
check 200 GET "/subscriptions/me/history" "$MEMBER"
check 200 POST "/subscriptions/me" "$MEMBER" '{"membershipPlanId":2,"paymentMethod":"Online"}'
check 409 POST "/subscriptions/me" "$MEMBER" '{"membershipPlanId":2,"paymentMethod":"Online"}'
check 200 GET "/payments/me" "$MEMBER"
check 200 GET "/workout-plans/me" "$MEMBER"
check 200 GET "/workout-plans/me/today" "$MEMBER"; echo "   $(json | head -c 200)"
check 200 GET "/nutrition-plans/me" "$MEMBER"; echo "   $(json | grep -o '"totalCalories":[0-9]*,"totalProtein":[0-9.]*')"
check 200 GET "/progress/me" "$MEMBER"
check 200 POST "/progress" "$MEMBER" "{\"date\":\"$(date +%Y-%m-%d)\",\"weightKg\":83.4,\"bodyFatPercentage\":14.2,\"armsCm\":40}"
PROG_ID=$(json | grep -o "\"id\":[0-9]*" | head -1 | grep -o "[0-9]*")
check 400 POST "/progress" "$MEMBER" '{"date":"2099-01-01","weightKg":5}'
check 200 PUT "/progress/$PROG_ID" "$MEMBER" "{\"date\":\"$(date +%Y-%m-%d)\",\"weightKg\":83.1}"
check 200 DELETE "/progress/$PROG_ID" "$MEMBER"
check 403 GET "/members/2" "$MEMBER"
check 200 GET "/classes/schedule" "$MEMBER"; echo "   booked-by-me: $(json | grep -o '"isBookedByMe":true' | wc -l)"

# Booking the 1-capacity class next Monday
NEXT_MON=$(for i in 1 2 3 4 5 6 7; do d=$(date -d "+$i day" +%Y-%m-%d); [ "$(date -d $d +%u)" = 1 ] && echo $d && break; done)
NEXT_TUE=$(date -d "$NEXT_MON +1 day" +%Y-%m-%d)
check 400 POST "/bookings" "$MEMBER" "{\"gymClassId\":$CLASS_ID,\"classDate\":\"$NEXT_TUE\"}"
check 200 POST "/bookings" "$MEMBER" "{\"gymClassId\":$CLASS_ID,\"classDate\":\"$NEXT_MON\"}"
BOOK_ID=$(json | grep -o "\"id\":[0-9]*" | head -1 | grep -o "[0-9]*")
check 409 POST "/bookings" "$MEMBER" "{\"gymClassId\":$CLASS_ID,\"classDate\":\"$NEXT_MON\"}"
check 200 GET "/members?membershipState=Active&pageSize=50" "$ADMIN"; M2_EMAIL=$(json | grep -o "\"email\":\"[^\"]*\"" | cut -d\" -f4 | grep -v "^member@" | head -1); echo "   second member: $M2_EMAIL"; M2=$(login $M2_EMAIL Member@12345)
check 409 POST "/bookings" "$M2" "{\"gymClassId\":$CLASS_ID,\"classDate\":\"$NEXT_MON\"}"   # full (or no membership)
echo "   (youssef) $(json | grep -o '"message":"[^"]*"')"
check 200 GET "/bookings/me?upcoming=true" "$MEMBER"
check 200 DELETE "/bookings/$BOOK_ID" "$MEMBER"
check 200 POST "/bookings" "$MEMBER" "{\"gymClassId\":$CLASS_ID,\"classDate\":\"$NEXT_MON\"}"   # re-book after cancel
check 400 PATCH "/bookings/$BOOK_ID/attendance" "$ADMIN" '{"status":"Attended"}'   # future class

echo "== Trainer"
check 200 GET "/trainers/me" "$TRAINER"
check 200 PUT "/trainers/me" "$TRAINER" '{"bio":"Updated bio for Marcus.","instagramUrl":"https://instagram.com/marcus"}'
check 200 GET "/trainers/me/dashboard" "$TRAINER"; echo "   $(json | head -c 250)"
check 200 GET "/trainers/me/members" "$TRAINER"
check 200 GET "/trainers/me/schedule" "$TRAINER"
check 200 GET "/members/1" "$TRAINER"
check 403 GET "/members/1" "$OTHER_TRAINER"
check 200 GET "/progress/member/1" "$TRAINER"
check 403 GET "/progress/member/1" "$OTHER_TRAINER"
check 200 GET "/workout-plans" "$TRAINER"
check 200 GET "/exercises?muscleGroup=Chest&pageSize=50" "$TRAINER"
check 201 POST "/workout-plans" "$TRAINER" '{"memberProfileId":1,"title":"Strength Block","startDate":"2026-11-08","days":[{"dayOfWeek":"Saturday","title":"Squat day","exercises":[{"exerciseId":15,"sets":5,"reps":"5","restSeconds":180}]},{"dayOfWeek":"Sunday","title":"Rest","isRestDay":true}]}'
WP_ID=$(newid)
check 400 POST "/workout-plans" "$TRAINER" '{"memberProfileId":1,"title":"Bad","startDate":"2026-11-08","days":[{"dayOfWeek":"Saturday","title":"A","exercises":[]},{"dayOfWeek":"Saturday","title":"B","exercises":[]}]}'
check 400 POST "/workout-plans" "$TRAINER" '{"memberProfileId":1,"title":"Bad ex","startDate":"2026-11-08","days":[{"dayOfWeek":"Saturday","title":"A","exercises":[{"exerciseId":9999,"sets":3,"reps":"10","restSeconds":60}]}]}'
check 403 POST "/workout-plans" "$OTHER_TRAINER" '{"memberProfileId":1,"title":"Nope","startDate":"2026-11-08","days":[{"dayOfWeek":"Saturday","title":"Rest","isRestDay":true}]}'
check 200 PUT "/workout-plans/$WP_ID" "$TRAINER" '{"memberProfileId":1,"title":"Strength Block v2","startDate":"2026-11-08","days":[{"dayOfWeek":"Monday","title":"Bench","exercises":[{"exerciseId":1,"sets":5,"reps":"5","restSeconds":180},{"exerciseId":2,"sets":3,"reps":"8-10","restSeconds":90}]}]}'
check 200 GET "/workout-plans/me" "$MEMBER"; echo "   active plan: $(json | grep -o '"title":"[^"]*"' | head -1)"
check 201 POST "/nutrition-plans" "$TRAINER" '{"memberProfileId":1,"title":"Cut 2400","dailyCalories":2400,"startDate":"2026-11-08","meals":[{"name":"Breakfast","time":"08:00:00","description":"Eggs and oats","calories":600,"proteinGrams":40,"carbsGrams":60,"fatGrams":20}]}'
check 200 GET "/classes/2/roster?date=$NEXT_MON" "$TRAINER"
check 403 GET "/classes/2/roster?date=$NEXT_MON" "$OTHER_TRAINER"
check 400 GET "/classes/2/roster?date=$NEXT_TUE" "$TRAINER"

echo "== Auth refresh & validation"
check 400 POST "/auth/register" - '{"firstName":"","lastName":"","email":"bad","password":"x","confirmPassword":"y"}'

# Cleanup created class & trainer (trainer has no classes/plans)
check 200 DELETE "/classes/$CLASS_ID" "$ADMIN"
check 200 DELETE "/workout-plans/$WP_ID" "$TRAINER"

echo; echo "RESULT: $PASS passed, $FAIL failed"
