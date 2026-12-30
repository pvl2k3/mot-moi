package messagix

import (
	"context"
	"math/rand/v2"
	"time"

	"github.com/rs/zerolog"
)

// Meta doesn't push unencrypted messages on the web socket for accounts with open write enabled, and the sequence
// bumps that are supposed to trigger a resnapshot don't always arrive either. Clients that can't use the native mailbox
// stream would then only see new messages after reconnecting, so take a snapshot regularly while the connection is quiet.
var (
	mailboxPollInterval     = 60 * time.Second // while there has been activity recently
	mailboxPollIdleInterval = 2 * time.Minute  // after mailboxPollIdleAfter without any new activity
	mailboxPollIdleAfter    = 30 * time.Minute
)

const (
	mailboxPollMaxFailures     = 5         // failed snapshots in a row before the socket is replaced
	mailboxPollReconnectWindow = time.Hour // but not more often than this
)

// nextMailboxPoll returns how long to wait before checking the mailbox again. The time is randomized by ±25 %.
func (st *mailboxResnapshotState) nextMailboxPoll(now time.Time) time.Duration {
	st.Lock()
	defer st.Unlock()
	interval := mailboxPollInterval
	if now.Sub(st.lastChange) > mailboxPollIdleAfter {
		interval = mailboxPollIdleInterval
	}
	interval += rand.N(interval/2+1) - interval/4
	if wait := interval - now.Sub(st.last); wait > 0 && wait < interval {
		return wait
	}
	return interval
}

// pollMailbox keeps scheduling snapshots until the session it was started for ends.
func (c *Client) pollMailbox(ctx context.Context, session uint64) {
	st := &c.mailboxResnapshot
	st.Lock()
	if session == 0 || st.session != session || st.polling == session {
		st.Unlock()
		return
	}
	st.polling = session
	st.lastChange = time.Now()
	st.Unlock()
	zerolog.Ctx(ctx).Debug().Msg("Starting mailbox polling")
	for {
		select {
		case <-ctx.Done():
			return
		case <-time.After(st.nextMailboxPoll(time.Now())):
		}
		st.Lock()
		current, recent := st.session == session, time.Since(st.last) < mailboxPollInterval/2
		st.Unlock()
		if !current {
			return
		} else if !recent {
			c.scheduleMailboxResnapshotSession(ctx, session)
		}
	}
}

// noteResultLocked counts snapshots that failed in a row and reports when the connection should be replaced.
func (st *mailboxResnapshotState) noteResultLocked(ok, rateLimited bool) (reconnect bool) {
	if ok || rateLimited {
		if ok {
			st.failures = 0
		}
		return false
	}
	st.failures++
	if st.failures < mailboxPollMaxFailures || time.Since(st.lastForced) < mailboxPollReconnectWindow {
		return false
	}
	st.failures = 0
	st.lastForced = time.Now()
	return true
}
