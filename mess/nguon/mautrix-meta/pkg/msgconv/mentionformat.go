// mautrix-meta - A Matrix-Facebook Messenger and Instagram DM puppeting bridge.
// Copyright (C) 2026 Tulir Asokan
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.

package msgconv

import (
	"context"
	"strings"

	"github.com/rs/zerolog"
	"maunium.net/go/mautrix/bridgev2/database"

	"go.mau.fi/mautrix-meta/pkg/messagix/socket"
)

// Mentions of the whole thread, silent messages and Meta AI don't have a documented format. The defaults below are
// overridden by what the official clients of the people in the chats are seen using. The one for Meta AI has been seen
// in real chats, the other two are guesses.

type mentionIDKind string

const (
	mentionIDThread mentionIDKind = "thread"
	mentionIDSender mentionIDKind = "sender"
	mentionIDAI     mentionIDKind = "ai"
	mentionIDZero   mentionIDKind = "zero"
	mentionIDOther  mentionIDKind = "other"
)

type mentionFormat struct {
	Type socket.MentionType
	ID   mentionIDKind
}

var defaultMentionFormats = map[socket.MentionType]mentionFormat{
	socket.MentionTypeThread: {socket.MentionTypeThread, mentionIDThread},
	socket.MentionTypeSilent: {socket.MentionTypeSilent, mentionIDThread},
	socket.MentionTypeAI:     {socket.MentionTypeAI, mentionIDZero},
}

const mentionFormatKeyPrefix database.Key = "meta_mention_format_"

func (mc *MessageConverter) getMentionFormat(ctx context.Context, what socket.MentionType) mentionFormat {
	if cached, ok := mc.mentionFormats.Load(what); ok {
		return cached.(mentionFormat)
	}
	format := defaultMentionFormats[what]
	mentionType, idKind, ok := strings.Cut(mc.Bridge.DB.KV.Get(ctx, mentionFormatKeyPrefix+database.Key(what)), " ")
	if ok {
		format = mentionFormat{socket.MentionType(mentionType), mentionIDKind(idKind)}
	}
	mc.mentionFormats.Store(what, format)
	return format
}

// fillCommandMentions adds the IDs to the mentions that the HTML parser returned without one.
func (mc *MessageConverter) fillCommandMentions(ctx context.Context, mentions socket.Mentions, threadID, selfID int64) {
	for i := range mentions {
		if _, ok := defaultMentionFormats[mentions[i].Type]; !ok || mentions[i].ID != 0 {
			continue
		}
		format := mc.getMentionFormat(ctx, mentions[i].Type)
		mentions[i].Type = format.Type
		switch format.ID {
		case mentionIDThread:
			mentions[i].ID = threadID
		case mentionIDSender:
			mentions[i].ID = selfID
		case mentionIDAI:
			mentions[i].ID = metaAIMessengerID
		}
	}
}

// ObserveMentionFormat remembers how the official clients mention things other than people.
// Only the kinds of the mentions are logged, not the IDs or the text.
func (mc *MessageConverter) ObserveMentionFormat(ctx context.Context, data *socket.MentionData, threadID, senderID int64) {
	if data.MentionIDs == "" {
		return
	}
	mentions, err := data.Parse()
	if err != nil {
		return
	}
	for _, mention := range mentions {
		what := mention.Type
		if what == "" || what == socket.MentionTypeUnknown {
			continue
		} else if mention.ID == metaAIMessengerID {
			what = socket.MentionTypeAI
		} else if what == socket.MentionTypePerson {
			continue
		}
		seen := mentionFormat{Type: mention.Type, ID: mentionIDOther}
		switch mention.ID {
		case metaAIMessengerID:
			seen.ID = mentionIDAI
		case threadID:
			seen.ID = mentionIDThread
		case senderID:
			seen.ID = mentionIDSender
		case 0:
			seen.ID = mentionIDZero
		}
		if _, alreadySeen := mc.seenMentionFormats.LoadOrStore(seen, true); !alreadySeen {
			zerolog.Ctx(ctx).Warn().Msgf("Saw mention format: type %q, id %s", seen.Type, seen.ID)
		}
		if _, ok := defaultMentionFormats[what]; !ok || seen.ID == mentionIDOther {
			continue
		}
		current := mc.getMentionFormat(ctx, what)
		if threadID == senderID && seen.ID == mentionIDThread {
			// In a DM the thread has the same ID as the other user, so this doesn't tell which one is right.
			seen.ID = current.ID
		}
		if seen == current || (what == socket.MentionTypeAI && seen.Type != socket.MentionTypeAI && seen.Type != socket.MentionTypePerson) {
			continue
		}
		mc.mentionFormats.Store(what, seen)
		mc.Bridge.DB.KV.Set(ctx, mentionFormatKeyPrefix+database.Key(what), string(seen.Type)+" "+string(seen.ID))
	}
}
