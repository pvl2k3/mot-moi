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

package textfmt

import (
	"cmp"
	"context"
	"regexp"
	"slices"
	"sort"
	"strconv"
	"strings"

	"github.com/rs/zerolog"
	"go.mau.fi/util/random"
	"go.mau.fi/whatsmeow/proto/waCommon"
	"go.mau.fi/whatsmeow/types"
	"google.golang.org/protobuf/proto"
	"maunium.net/go/mautrix/bridgev2"
	"maunium.net/go/mautrix/event"
	"maunium.net/go/mautrix/format"
	"maunium.net/go/mautrix/id"

	"go.mau.fi/mautrix-meta/pkg/messagix/socket"
	"go.mau.fi/mautrix-meta/pkg/metaid"
)

type MatrixHTMLParser struct {
	f *format.HTMLParser
	b *bridgev2.Bridge
}

func NewMatrixParser(b *bridgev2.Bridge) *MatrixHTMLParser {
	mhp := &MatrixHTMLParser{b: b}
	mhp.f = &format.HTMLParser{
		TabsToSpaces:   -1,
		Newline:        "\n",
		HorizontalLine: "\n---\n",
		PillConverter:  mhp.convertPill,
		BoldConverter: func(text string, ctx format.Context) string {
			return "*" + text + "*"
		},
		ItalicConverter: func(text string, ctx format.Context) string {
			return "_" + text + "_"
		},
		StrikethroughConverter: func(text string, ctx format.Context) string {
			return "~" + text + "~"
		},
		MonospaceConverter: func(text string, ctx format.Context) string {
			return "`" + text + "`"
		},
		MonospaceBlockConverter: func(code, language string, ctx format.Context) string {
			if metaCodeBlockLanguages[language] {
				return "```" + language + "\n" + code + "\n```"
			}
			return "```\n" + code + "\n```"
		},
	}
	return mhp
}

// CommandMentionPrefix is the start of the localpart of pseudo user IDs that stand for the things
// other than people that can be mentioned on Messenger. The rest of the localpart is the mention type.
// The text of the pill is sent as-is.
const CommandMentionPrefix = "@mention."

func parseCommandMention(mxid string) (socket.MentionType, bool) {
	rest, ok := strings.CutPrefix(mxid, CommandMentionPrefix)
	if !ok {
		return "", false
	}
	localpart, _, _ := strings.Cut(rest, ":")
	switch mentionType := socket.MentionType(localpart); mentionType {
	case socket.MentionTypeThread, socket.MentionTypeSilent, socket.MentionTypeAI:
		return mentionType, true
	default:
		return "", false
	}
}

// Parse converts Matrix HTML to text and mentions. For mentions of the whole thread, silent messages and Meta AI,
// the ID in the returned mention is zero and has to be filled by the caller.
func (mhp *MatrixHTMLParser) Parse(ctx context.Context, content *event.MessageEventContent, portal *bridgev2.Portal) (string, socket.Mentions) {
	if content.Format != event.FormatHTML {
		return content.Body, nil
	}
	mentions := make([]*MetaMention, 0)

	// Every line break in the input is a <br>, and spaces must be sent the way they were typed.
	parseCtx := format.NewContext(ctx).WithWhitespace()
	parseCtx.ReturnData["mentions"] = &mentions
	parseCtx.ReturnData["portal"] = portal
	parsed := mhp.f.Parse(content.FormattedBody, parseCtx)

	var socketMentions socket.Mentions

	for _, mention := range mentions {
		mentionIndex := strings.Index(parsed, mention.Locator)
		if mentionIndex == -1 {
			zerolog.Ctx(ctx).Warn().Any("mention", mention).Msg("Mention not found in parsed body")
			continue
		}

		parsed = parsed[:mentionIndex] + "@" + mention.Name + parsed[mentionIndex+len(mention.Locator):]

		socketMentions = append(socketMentions, socket.Mention{
			ID:     mention.UserID,
			Offset: len(NewUTF16String(parsed[:mentionIndex])),
			Length: len(NewUTF16String("@" + mention.Name)),
			Type:   cmp.Or(mention.Type, socket.MentionTypePerson),
		})
	}

	return parsed, socketMentions
}

var roomMentionRegex = regexp.MustCompile(`(^|\s)@room($|[\s,!?]|\.(?:\s|$))`)

func RoomMentionToMeta(text string, mentions socket.Mentions, threadID int64) (string, socket.Mentions) {
	start, offset := -1, 0
	for _, match := range roomMentionRegex.FindAllStringSubmatchIndex(text, -1) {
		offset = len(NewUTF16String(text[:match[3]]))
		if !slices.ContainsFunc(mentions, func(m socket.Mention) bool { return m.Offset == offset }) {
			start = match[3]
			break
		}
	}
	if start == -1 {
		return text, mentions
	}
	const everyone = "@everyone"
	text = text[:start] + everyone + text[start+len("@room"):]
	shift := len(everyone) - len("@room")
	for i := range mentions {
		if mentions[i].Offset >= offset {
			mentions[i].Offset += shift
		}
	}
	mentions = append(mentions, socket.Mention{
		ID:     threadID,
		Offset: offset,
		Length: len(everyone),
		Type:   socket.MentionTypeThread,
	})
	sort.Sort(mentions)
	return text, mentions
}

func (mhp *MatrixHTMLParser) ParseWhatsApp(ctx context.Context, content *event.MessageEventContent, portal *bridgev2.Portal) (string, []string, []*waCommon.Command) {
	if content.Format != event.FormatHTML {
		return content.Body, nil, nil
	}
	mentions := make([]string, 0)
	commandMentions := make([]*MetaMention, 0)

	// Every line break in the input is a <br>, and spaces must be sent the way they were typed.
	parseCtx := format.NewContext(ctx).WithWhitespace()
	parseCtx.ReturnData["waMentions"] = &mentions
	parseCtx.ReturnData["mentions"] = &commandMentions
	parseCtx.ReturnData["portal"] = portal
	parsed := mhp.f.Parse(content.FormattedBody, parseCtx)

	var commands []*waCommon.Command
	for _, mention := range commandMentions {
		index := strings.Index(parsed, mention.Locator)
		if index == -1 {
			zerolog.Ctx(ctx).Warn().Any("mention", mention).Msg("Mention not found in parsed body")
			continue
		}
		text := "@" + mention.Name
		parsed = parsed[:index] + text + parsed[index+len(mention.Locator):]
		var commandType waCommon.Command_CommandType
		switch mention.Type {
		case socket.MentionTypeThread:
			commandType = waCommon.Command_EVERYONE
		case socket.MentionTypeSilent:
			commandType = waCommon.Command_SILENT
		default:
			// Meta AI can't read encrypted chats, so there's nothing to call.
			continue
		}
		commands = append(commands, &waCommon.Command{
			CommandType: commandType.Enum(),
			Offset:      proto.Uint32(uint32(len(NewUTF16String(parsed[:index])))),
			Length:      proto.Uint32(uint32(len(NewUTF16String(text)))),
		})
	}

	return parsed, mentions, commands
}

const mentionLocator = "meta_mention_"

type MetaMention struct {
	Locator string
	Name    string
	UserID  int64
	Type    socket.MentionType
}

func NewMetaMention(userID int64, name string) *MetaMention {
	return &MetaMention{
		Locator: mentionLocator + random.String(16),
		Name:    name,
		UserID:  userID,
	}
}

func (mhp *MatrixHTMLParser) convertPill(displayname, mxid, eventID string, ctx format.Context) string {
	if len(mxid) == 0 || mxid[0] != '@' {
		return format.DefaultPillConverter(displayname, mxid, eventID, ctx)
	}
	if mentionType, ok := parseCommandMention(mxid); ok {
		mention := NewMetaMention(0, strings.TrimPrefix(displayname, "@"))
		mention.Type = mentionType
		mentions := ctx.ReturnData["mentions"].(*[]*MetaMention)
		*mentions = append(*mentions, mention)
		return mention.Locator
	}
	var userID int64
	var username string
	ghost, err := mhp.b.GetGhostByMXID(ctx.Ctx, id.UserID(mxid))
	if err != nil {
		zerolog.Ctx(ctx.Ctx).Err(err).Str("mxid", mxid).Msg("Failed to get user for mention")
		return displayname
	} else if ghost != nil {
		username = ghost.Metadata.(*metaid.GhostMetadata).Username
		if username == "" {
			username = ghost.Name
		}
		userID = metaid.ParseUserID(ghost.ID)
		if userID == 0 {
			return displayname
		}
	} else if user, err := mhp.b.GetExistingUserByMXID(ctx.Ctx, id.UserID(mxid)); err != nil {
		zerolog.Ctx(ctx.Ctx).Err(err).Str("mxid", mxid).Msg("Failed to get user for mention")
		return displayname
	} else if user != nil {
		portal := ctx.ReturnData["portal"].(*bridgev2.Portal)
		login, _, _ := portal.FindPreferredLogin(ctx.Ctx, user, false)
		if login == nil {
			return displayname
		}
		userID = metaid.ParseUserLoginID(login.ID)
		if login.Metadata.(*metaid.UserLoginMetadata).Platform.IsMessenger() || login.RemoteProfile.Username == "" {
			username = login.RemoteProfile.Name
		} else {
			username = login.RemoteProfile.Username
		}
	} else {
		return displayname
	}
	if waMentions, ok := ctx.ReturnData["waMentions"].(*[]string); ok {
		mentionedJID := types.NewJID(strconv.FormatInt(userID, 10), types.MessengerServer).String()
		*waMentions = append(*waMentions, mentionedJID)
		return "@" + mentionedJID
	}
	mention := NewMetaMention(userID, username)
	mentions := ctx.ReturnData["mentions"].(*[]*MetaMention)
	*mentions = append(*mentions, mention)
	return mention.Locator
}
