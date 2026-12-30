package messagix

import (
	"context"
	"testing"
	"time"
)

func TestNextMailboxPoll(t *testing.T) {
	now := time.Now()
	for _, tc := range []struct {
		name             string
		last, lastChange time.Time
		min, max         time.Duration
	}{
		{"active, just checked", now, now, 45 * time.Second, 75 * time.Second},
		{"active, checked 30 s ago", now.Add(-30 * time.Second), now, 15 * time.Second, 45 * time.Second},
		{"idle, just checked", now, now.Add(-time.Hour), 90 * time.Second, 150 * time.Second},
		{"never checked", time.Time{}, now, 45 * time.Second, 75 * time.Second},
		{"checked long ago", now.Add(-time.Hour), now, 45 * time.Second, 75 * time.Second},
	} {
		st := &mailboxResnapshotState{last: tc.last, lastChange: tc.lastChange}
		for range 2000 {
			if got := st.nextMailboxPoll(now); got < tc.min || got > tc.max {
				t.Fatalf("%s: %v is not between %v and %v", tc.name, got, tc.min, tc.max)
			}
		}
	}
}

func TestNoteResult(t *testing.T) {
	st := &mailboxResnapshotState{}
	fail := func(n int) (reconnects int) {
		for range n {
			if st.noteResultLocked(false, false) {
				reconnects++
			}
		}
		return
	}
	if fail(mailboxPollMaxFailures-1) != 0 {
		t.Fatal("reconnected too early")
	}
	st.noteResultLocked(true, false)
	if fail(mailboxPollMaxFailures-1) != 0 {
		t.Fatal("a successful snapshot must reset the count")
	}
	st.noteResultLocked(false, true)
	if fail(1) != 1 {
		t.Fatal("must reconnect after too many failures")
	}
	if fail(200) != 0 {
		t.Fatal("must not reconnect again so soon")
	}
	st.lastForced = time.Now().Add(-2 * mailboxPollReconnectWindow)
	if fail(1) != 1 {
		t.Fatal("must reconnect again later")
	}
}

func TestPollMailbox(t *testing.T) {
	oldInterval, oldIdle := mailboxPollInterval, mailboxPollIdleInterval
	mailboxPollInterval, mailboxPollIdleInterval = 20*time.Millisecond, 20*time.Millisecond
	defer func() { mailboxPollInterval, mailboxPollIdleInterval = oldInterval, oldIdle }()

	c := &Client{}
	st := &c.mailboxResnapshot
	start := func(ctx context.Context, session uint64) chan struct{} {
		done := make(chan struct{})
		go func() {
			c.pollMailbox(ctx, session)
			close(done)
		}()
		return done
	}
	wait := func(what string, f func() bool) {
		t.Helper()
		for range 200 {
			st.Lock()
			ok := f()
			st.Unlock()
			if ok {
				return
			}
			time.Sleep(5 * time.Millisecond)
		}
		t.Fatal(what)
	}
	ended := func(what string, ch chan struct{}) {
		t.Helper()
		select {
		case <-ch:
		case <-time.After(time.Second):
			t.Fatal(what)
		}
	}

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	st.session, st.sessionCtx, st.last = 7, ctx, time.Now()
	ended("a loop for another session must not start", start(ctx, 6))
	ended("a loop without a session must not start", start(ctx, 0))

	first := start(ctx, 7)
	wait("the loop didn't start", func() bool { return st.polling == 7 })
	ended("only one loop per session", start(ctx, 7))
	wait("no snapshot was scheduled", func() bool { return st.pending && st.timer != nil })
	// the library's own minimum interval still applies, so nothing must have run yet
	st.Lock()
	if st.running {
		t.Error("ran before the minimum interval")
	}
	st.stopLocked()
	st.Unlock()
	ended("the loop must end with its session", first)

	ctx2, cancel2 := context.WithCancel(ctx)
	st.Lock()
	st.session++
	st.sessionCtx = ctx2
	session := st.session
	st.Unlock()
	second := start(ctx2, session)
	wait("no loop for the new session", func() bool { return st.polling == session })
	cancel2()
	ended("the loop must end with the connection", second)
}
