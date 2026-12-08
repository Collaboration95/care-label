# Care Label — SPEC (v2 finalist B, canonical)

**Pitch:** Make a care label that tells your friends what helps on a rough day.
**Tagline:** Not a diagnosis. A care label.
Present Care Label as complementary to Beyond the Label's everyday supportive actions.
**Repo:** new, `care-label`. Source: hack/v2/ideas/gen2/B-care-label.md (variant B1), review thread V1 (hack/reviews/v2-blind-ideas.md), red team hack/reviews/v2-gen1.md.

## The problem moment
A friend texts "rough day" or goes quiet for three days. You care, but you don't know whether they want advice, company or to be left alone, so you send a 😢 or nothing (uncertainty). The friend doesn't want to explain what helps, because asking feels like being a burden (stigma, self-reliance). Groups quietly stop inviting the quiet one (norms).

## Who
ITE / poly / JC / uni students (16–25) in an existing small group: a CCA, project group, NS section, hall floor or friend trio. Everyone **can** make a label, not just "the person with depression", so nobody is singled out. In group sessions, anyone can try a fictional example, keep a private draft, share later, or pass invisibly. There are no round-robin swaps and no participation tallies.

## The one flow (5 screens)
1. **Basket.** Two doors: "Ramble 30 s" (voice or text: *when I'm low I…* / *what helps* / *please don't…*) or **"Just vibes"**, a ready-made generic label. Just vibes is first-class, with no disclosure pressure.
2. **Stitch (the wow).** Peggy stitches your ramble, in your words, into a cotton laundry tag:
   - **3 wash symbols** redrawn as care icons. One or two are highlighted as "mine": **Just Listen** (a hand-wash bowl), **Help Me Sort** (a fold square), **Distract Me** (a tumble circle).
   - **Keep jio-ing me:** "If I'm quiet 3 days, still invite. No need to reply."
   - **Please don't:** one line ("Do not wring for details").
   - **Who I'd want looped in:** "If it's ever really heavy, bringing in an adult is loyalty, not snitching", plus a chosen person. Options are offered in this order: school counsellor · mindline 1771 · a trusted adult I name. Nothing is pre-filled (not Mum by default). Never called a "safety plan", and never makes a friend the rescuer.
   - Fine print: "A care label, not a diagnosis."
3. **Swap.** Edit any line, then share as a PNG or sticker to chosen friends. **The label image living in the chat is the everyday touch.** For optional link sharing, keep label data in the URL **fragment** (#…), which browsers omit from their HTTP requests. Test generic previews in the supported chat apps. Anyone with the complete link can read or forward it. Sharing is owner-initiated and private by default.
4. **Clothesline (a convenience).** Friends' labels you've saved hang on a little HDB bamboo pole (the label image in the chat works without it). When a friend says "rough day", you tap their tag.
5. **Move card (the behaviour).** It shows their symbol (e.g. **Just Listen**) and one move in their own words ("sit with me, no advice"). You do it in WhatsApp. Tap "Did it ✓" (stored locally). Peggy nods: "Seat saved."

The safety screen is reachable from every screen (see below).

## Wow moment (projector)
A fictional Singlish ramble ("idk when I'm sian I just go MIA, don't lecture me, just bring bubble tea and sit") stitches into a personal laundry tag. In the 20-second shot, one friend finds the approved image in chat and offers to save a seat. The optional Clothesline displays only tags saved or imported on that phone.

## Character
**Peggy**, a plump olive-backed sunbird with a wooden clothes-peg beak and a red thread. [NParks on Singapore's sunbirds](https://www.nparks.gov.sg/publications-resources/articles/identifying-the-sunbirds-of-singapore)
- **Poses:** Stitching (bobbing with thread) · Clipping (on the pole) · Nod (wing tuck) · **Still** (safety: wings folded, muted, no puns).
- **Voice (≤6 words):** "Spill messy. I'll stitch neat." · "Just vibes? Also valid." · "Loyalty, not snitching." · "Seat saved."

## PS mapping
| Outcome | Screen | Behaviour metric | Barrier |
|---|---|---|---|
| ① Concrete, respectful action | Chat image or Move card | **Primary: recipient-reported welcome offer or re-invite in the past 14 days**, same question in both arms. Reader "Did it" taps stay local and separate. | Uncertainty ("what do they want?") |
| ② Inclusive spaces | Universal labels + "keep jio-ing me" + Just vibes | Recipient-reported re-invites and unwelcome offers. Optional attitude item on a theme in the BtL evaluation. | Stigma about disclosure, norms ("leave them alone") |
| ③ Help-seeking as strength | "Who I'd want looped in" | Optional willingness item in both arms. Privately record whether the owner chose an adult or service as a preference. | Self-reliance ("help = weakness") |

## Evidence (safe wording only; see hack/v2/research/behaviour-evidence.md)
- **Problem gap:** the hackathon brief cites a Beyond the Label evaluation suggesting a gap between awareness and supportive attitudes. Resource awareness was reported as **94.1% of 2,087 BtL programme participants (FY2025, secondary press)**. The original evaluation could not be independently verified. Hart 2022: "Teen MHFA improved students' intended responses to a peer in a vignette, while measured peer-helping behaviours did not significantly improve at 12 months."
- **Design anchors:**
  - Mulfinger 2018 (HOP): "A small adolescent trial found that peer-led support for personal disclosure decisions reduced stigma stress and improved short-term quality of life." This is why the user chooses what to share.
  - WRAP's [supporter worksheet](https://www.wellnessrecoveryactionplan.com/wp-content/uploads/2015/07/CrisisPlan2012Manual.pdf#page=3) inspires the preference field. [Cook et al. (2012)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3406522/) studied the full multi-session programme for adults with severe and persistent mental illness.
- **SG:** In a 2016 survey of 940 Singapore students aged 14–18, 35.1% anticipated that most friends would see them as weak if they thought they had a mental illness. [Pang et al. (2017), Table 4](https://doi.org/10.1136/bmjopen-2017-016432)
- **What we'll test:** randomise by group (whole CCA or intake) to Care Label or a generic tip card, with the **same outcome in both arms**. Recipients are asked: "In the past 14 days, did your friend offer company or invite you again in a way you wanted?" (yes / no / no opportunity / unwelcome / skip). Counts and denominators are reported by arm.

## Safety
- **"When quiet stops being ordinary":** every label and the facilitator guide include the proposed copy "If I'm quiet much longer than usual, or you're worried, check in today and loop someone in."
- **No impossible states in the UI:** the app can't know a friend is having a rough day (no accounts, no monitoring), so there's no status badge. The friend tells you in chat, and *you* open their tag. Contact fields are blank by default.
- **Every export and every move card** carries a footer legible at chat size: "Everyday preference. Ask what helps today. Danger now? Call 995." A screenshot of "leave me alone" must never stop a friend from getting help.
- **Testable gate:** the full draft is held before animation, save or export. On detected danger, uncertain transcription, a failed check or a timeout, no tag is generated, and plain human-help options show instead. Help stays reachable regardless of detection. The test set covers indirect Singlish distress, a transcription error, a timeout and unsafe instructions.
- **Two-beat gate:** on-device input pre-screen, then a risk check of the full cloud draft before release, including after edits. When the gate detects danger, suppress the tag and switch to Still Peggy and the human card.
- **Persistent "talk to a person now":** **995** first for immediate danger · **SOS 1767** · **SOS CareText WhatsApp 9151 1767** · **mindline 1771** (WhatsApp +65 6669 1771).
- The Move card guides the reader to human help. "This feels heavy" shows "Who I'd want looped in" if the owner chose to share it.

## Privacy
- No accounts and no server database. Friends' labels, names and "Did it" taps stay on the phone.
- Live stitching is intended for the owner's own ramble. An owner could still include someone else's details. Ask them to omit those details, strip names before sending and allow review. Browser speech recognition may send audio to a vendor. Verify processing and retention before enabling live cloud use. The demo uses fictional voice and the pilot uses locally edited typed text or offline presets. Exported images can be forwarded, and shared copies persist after local deletion.
- **Consent:** under PDPC guidance, 13–17-year-olds may consent if they understand collection, use, disclosure, withdrawal and the consequences of consenting or withdrawing. Seek guardian consent when understanding is insufficient. Agree the process with the host's data-protection lead, including any stricter school policy and a private, plain-language opt-out. [PDPC guidance, §4.2](https://www.dataguidance.com/sites/default/files/advisory_guidelines_on_the_pdpa_for_childrens_personal_data_in_the_digital_environment_mar24.pdf#page=5)

## What's new vs existing
- **Prior art:** PIAL (Parenting: It's a Life), an Iowa State University partnership — 'Handle with Care' care-label activity. Theirs is a one-off class worksheet; ours is stitched from your words, lives in your friends' chat, and we count whether a friend acted. [Iowa State curriculum, p. 1](https://childwelfareproject.hs.iastate.edu/files/documents/2025-02/Current%20Curriculum%20Jan%20%26%23039%3B25.pdf#page=1)
- **Beyond the Label:** its mini-series suggests everyday half steps. The tag lets someone share the actions they prefer. [Beyond the Label](https://beyondthelabel.sg/btl-mini-series)
- **Kognito Friend2Friend:** adolescents practise in a role-play simulation. The tag shares an existing friend's preferences. [Kognito](https://kognito.com/solution/friend2friend/)
- **Empact's Chat Circles:** scheduled conversations pair young people with volunteer listeners. The tag's two-minute creation and five-second reading times are design targets. [MCCY](https://www.mccy.gov.sg/about-us/news-and-resources/launch-of-empact-s-chat-circles/)
- **MOE Peer Support Leaders and HPB-trained IHL peer supporters:** existing school and campus roles. The tag is designed for any friend in the target audience. [MOE](https://www.moe.gov.sg/news/parliamentary-replies/20210225-peer-support-network-programmes) · [HPB](https://www.hpb.gov.sg/schools/school-programmes/health-promoting-programmes-for-tertiary-institutions/)
- **mindline 1771:** direct human support. The owner can name it as a service to contact together.

## Distinctness vs the other finalists
| | A Hi-Lite v2 | **B Care Label** | D Plus-One |
|---|---|---|---|
| Who's struggling | the friend | anyone (universal) | me |
| When | the 1 am text | made on a calm day, read on rough days | before the scary step |
| Hero outcome | ① support | ② inclusion (all 3) | ③ help-seeking |
| Wow | the highlighter on your draft | the ramble stitches into a tag | the +1 Pass + the plate clangs off |

## Pilot + cost
- **Proposed outreach:** PAYM Sengkang East Youth Network for a paper activity at Rivervale CC, and Impart and young people with lived experience for copy review.
- **Month 1:** week 1 co-review copy. Week 2 target about 40 consenting participants in a feasibility pilot. Randomise whole CCAs or intakes and offer a ten-minute session in each group. Weeks 3–4 ask both arms the 14-day recipient question and optional attitude and willingness questions.
- **Cost (estimates pending quotes):** about S$300 for the first month (including about S$180 for printing and S$15 for fictional model tests, using an illustrative S$0.01 per stitched label). Static hosting assumes S$0/month within a suitable free tier. Ask PAYM about local funding and consider the NYC Microgrant. Eligibility and caps are to verify.

## Demo/build notes
- PWA, mobile-first, scripted demo mode (works with no key).
- Live mode: one model call to stitch the ramble into fixed fields, plus the safety checks before and after stitching.
- The label is an SVG → PNG export. The clothesline uses local storage.
