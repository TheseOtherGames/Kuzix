# Changelog

## 0.8.13 - 2027-01-01
- [feat] Meet Kubi, a glowing blue pixel cube who helps you
- [feat] Kubi gives tips on each page
- [feat] Kubi checks your quiz while you write it
- [feat] Kubi spots the hardest questions in your results
- [feat] Kubi can be turned off in the settings

## 0.8.12 - 2027-01-01
- [feat] Social login brings you back to the page you left
- [fix] Development site follows the configured server port
- [fix] Players who lose their connection show as disconnected
- [fix] Saving a new quiz twice no longer creates a duplicate
- [fix] Survey answers no longer lower your accuracy
- [fix] Forms that hide the score also hide it in your history
- [fix] Out loud reports only count the questions asked
- [fix] Sliders accept decimal bounds with a whole step
- [fix] A connection drop no longer ends the question
- [fix] Short Google and GitHub names work everywhere
- [fix] Long reorder answers no longer disconnect players
- [fix] A whole class can answer a form at once
- [fix] Exports open with accents in Excel
- [fix] Missing French error messages
- [security] Game server no longer crashes on oversized messages
- [security] Answers of a running game can't be read early
- [security] Scores only move once the answer is revealed
- [security] Changing your password also signs out host screens
- [security] Stricter limits on code guessing and message floods
- [security] Moderators can't moderate their own quizzes
- [security] Emails are only visible to user admins
- [security] Banned quizzes can't be duplicated
- [security] Deleting your account also erases it from form responses
- [security] Game connection library updated

## 0.8.11 - 2026-12-19
- [feat] Full-screen ranking every 2 questions, set it per quiz
- [feat] Ranking rows slide to their new place, scores count up
- [feat] Arrows show who moved up or down in the ranking
- [fix] Top 5 no longer overlaps the question on short screens

## 0.8.10 - 2026-12-06
- [feat] Forms tab: build forms with the quiz question types
- [feat] Share a form link, anyone can fill it anytime
- [feat] Form questions can have a right answer or none
- [feat] Forms can ask for a name, an email, or neither
- [feat] Forms can show or hide the score at the end
- [feat] Form questions can be required

## 0.8.9 - 2026-12-06
- [feat] Drag the slider preview to set the right answer
- [feat] Question pictures carry the Kuzix.fr logo as a watermark
- [feat] Upload larger pictures, up to 2 MB
- [feat] Pictures are only sent when the quiz is saved
- [feat] Pin questions: players drop a pin on the picture
- [feat] Players can drag their pin to adjust it
- [feat] Reorder questions: put shuffled words back in order
- [feat] Each player gets their own shuffle
- [feat] Players drag the items into order
- [feat] Role limit for items per reorder question (6 by default)
- [fix] Quiz exports keep question pictures
- [perf] Pictures are compressed on the server, smaller to store
- [style] Pin questions mark the picture as required
- [style] Reorder items get colourful tiles

## 0.8.8 - 2026-12-05
- [perf] Animated background no longer burns CPU

## 0.8.7 - 2026-12-04
- [feat] Add a picture or animated GIF to any question, with drag and drop
- [security] Uploaded pictures are checked, size-capped and served safely
- [style] Question pictures fill the host board, readable from afar

## 0.8.6 - 2026-12-02
- [feat] New Brain avatar

## 0.8.5 - 2026-12-01
- [feat] Change your password from the profile settings
- [feat] Phone remote: game controls in a bottom dock
- [feat] Brand kit: social image with usage tips
- [feat] Brand kit: icons, avatars and tone of voice
- [feat] Roles page: click any role badge to see every role
- [feat] Roles can lift a limit entirely with -1
- [fix] Phone remote top bar no longer overflows
- [fix] Brand kit shows the 6-digit game code
- [style] New landing page screenshots
- [style] New social sharing image with the white logo

## 0.8.4 - 2026-11-30
- [feat] Join code on the host screen during the game, opens the join panel

## 0.8.3 - 2026-11-30
- [feat] Out loud mode: option to hide the answers on screen
- [feat] Reorder answers in the quiz editor
- [feat] Quiz editor asks before discarding your changes
- [feat] Slider questions: players guess a number, exact or range
- [feat] AI prompt can also write slider questions
- [feat] Saving a quiz keeps you in the editor
- [feat] Add question button at the end of the quiz editor list
- [fix] Page no longer scrolls behind an open popup
- [fix] Double-tapping slider +/- buttons no longer zooms on mobile
- [style] Clearer discard button with a tooltip in the quiz editor
- [refactor] Groundwork to add new question types easily

## 0.8.2 - 2026-11-30
- [feat] Seasonal decorations: Christmas, Valentine's, April fools, beach, school, Halloween
- [feat] Settings to turn off decorations and animations
- [feat] Out loud mode: no phones, players answer in turns (#1, @GeoffreyGx)
- [feat] Changelog credits GitHub contributors
- [fix] One account per email, whatever its letter case
- [fix] Opening the remote window pauses the game
- [style] Issue links in the changelog stand out more
- [refactor] Game engine ready for more game modes

## 0.8.1 - 2026-11-28
- [feat] Drive a game from your phone as a remote
- [feat] Switch which device shows the game board
- [feat] Landing page shows the phone remote

## 0.8.0 - 2026-11-26
- [feat] Waiting room shows seats left and game settings
- [feat] Library cards count how many times a quiz was added
- [feat] Public creator cards with stats, search and sort
- [feat] Library authors link to their creator card
- [feat] First publish warns that your creator card goes public
- [feat] Back button on creator cards
- [feat] Add button explains itself in a tooltip
- [feat] Roles: badges with custom limits, given by admins
- [feat] Role badge on public profiles and library cards
- [feat] Roles can open chosen admin panel sections
- [feat] Four new activity charts on the admin dashboard
- [fix] A library quiz can only be added to your quizzes once
- [fix] Popups no longer scroll sideways
- [fix] Admin tables no longer scroll sideways
- [style] Redesigned host waiting room with join steps
- [style] New waiting room screenshot on the home page
- [style] Clearer author button with tooltip on library cards
- [style] Creator card quizzes no longer repeat the author
- [style] Tooltips stay readable on disabled buttons
- [style] Redesigned quiz preview with colourful question cards
- [style] Same action buttons in every admin table
- [style] Admin charts keep a comfortable width

## 0.7.0 - 2026-11-24
- [feat] Optional email confirmation for password sign-ups
- [feat] Games are capped at 30 players on the free plan
- [fix] Missing French translations for game join errors
- [fix] Deleted quizzes no longer count toward the quiz limit
- [fix] Background glows no longer blow up on phones
- [security] Stronger password rules on sign-up
- [security] Usernames need at least 3 characters
- [security] Google/GitHub login secures accounts registered with that email
- [security] Game codes can no longer be guessed in bulk
- [security] One player per connection when joining a game
- [security] Login links from someone else are refused
- [style] New "check your inbox" screen after sign-up
- [style] Confirmation email in Kuzix colours

## 0.6.4 - 2026-11-24
- [feat] Language button in the desktop header

## 0.6.3 - 2026-11-22
- [feat] New home page: screenshots, how it works, features, plans, FAQ
- [feat] Click a home page screenshot to see it full size
- [feat] Upcoming paid plans teased on the pricing section
- [feat] Home page sections can be linked directly
- [feat] Terms and legal pages listed for search engines
- [feat] Main pages described for Google sitelinks
- [fix] Server no longer crashes on a fresh database
- [style] Section dividers on the home page

## 0.6.2 - 2026-11-21
- [feat] QR code to join the game in the host lobby
- [feat] Quiz codes now use only numbers
- [fix] Mobile header no longer overflows with the admin tab

## 0.6.1 - 2026-11-17
- [feat] New avatars: wolf, sushi, bat, turtle, eagle, crow, phoenix, seal, clownfish, seahorse, starfish, French tacos, pineapple, noodles, kebab, pea pod, oak tree and armadillo
- [feat] New Plants avatar category with cactus and 10 new plants
- [feat] 45 new hats, face accessories and items
- [style] Avatar picker sorted into sections (one character family at a time, hats, face accessories and items too) with shorter, catchier family names
- [style] Redrawn octopus avatar

## 0.6.0 - 2026-11-15
- [feat] Public quiz library: browse, preview and copy quizzes shared by the community
- [feat] Publish your quizzes to the library, with a confirmation to publish or unpublish
- [feat] Copies show when they are out of date: see what the new version contains, then get the update
- [feat] Report a library quiz to the moderators; your report stays visible until it is reviewed
- [feat] Admin Reports section: review, dismiss, warn or ban reported quizzes
- [feat] Admins can warn or ban a quiz, with the history kept on the owner's account
- [feat] Admins can preview any quiz by clicking its title
- [feat] Data export includes the reports you sent
- [style] Colourful library cards with shape stickers and the author's avatar and name tag
- [refactor] Quizzes are referenced by a short random id

## 0.5.2 - 2026-11-14
- [feat] Download all your data from profile settings
- [feat] Legal notice explains how to download or delete your data

## 0.5.1 - 2026-11-13
- [feat] New pages open scrolled to the top
- [feat] Delete your account from profile settings
- [feat] Terms of use and legal notice pages, linked in the footer
- [style] Footer redesigned into brand, links and settings groups
- [refactor] Front code reorganised into a clearer folder layout
- [refactor] Pages split into smaller components
- [refactor] Similar components merged into shared ones

## 0.5.0 - 2026-11-13
- [feat] Results page shows full quiz, question and player stats
- [feat] Results open on the latest session, with a session picker
- [feat] Stats export adds correct answers and average time
- [feat] Export each session's player answers as CSV
- [feat] Exports no longer show whether a player has an account
- [feat] Results stats explain themselves with info bubbles
- [feat] Brand kit page: logos, colours and style
- [style] Results page session panel and stat tiles redesigned

## 0.4.3 - 2026-11-13
- [feat] Final podium always shows all three places
- [feat] Final ranking can be shown as a full list

## 0.4.2 - 2026-11-13
- [feat] Admin overview shows 30-day activity charts
- [feat] New dog avatar
- [feat] Logging out asks for confirmation
- [style] Game code boxes show random placeholder characters
- [style] Results page back button matches the app style
- [style] Modal close button matches the app style

## 0.4.1 - 2026-11-13
- [feat] Play button explains why it is disabled
- [feat] Every button shows its name on hover
- [feat] Each profile tab has its own link
- [feat] Profile shows your email and login methods
- [feat] What's new groups changes by type, with issue links
- [style] Game code entered in six separate boxes
- [style] Modal title stays visible while scrolling
- [style] Admin name tag fits the name

## 0.4.0 - 2026-11-13
- [feat] Your chosen answer stays hidden until the reveal
- [feat] Confirmation shown once your answer is received
- [feat] Every button shows a tooltip title on hover
- [feat] Copy button on the game code
- [feat] Tooltips on navigation bar buttons
- [fix] Repeated clicks no longer resend the same request
- [fix] Unknown game codes show an error on the home page
- [fix] Quiz codes only exist while the quiz is open
- [fix] Back to the home page after logging in
- [security] Requests are rate limited to prevent spam
- [style] Game bar buttons use the navigation tooltip
- [style] Quiz card details lined up at the bottom
- [style] Admin button moved to the end of the navigation bar

## 0.3.3 - 2026-11-13
- [feat] Link previews and better search engine listing
- [style] Fullscreen windows on mobile
- [style] New logo and browser tab icon

## 0.3.2 - 2026-11-12
- [feat] Character counter on nickname fields
- [feat] What's new: a changelog window, opened from the version button in the footer
- [style] "Beta" badge on the logo

## 0.3.1 - 2026-11-12
- [feat] Admin area: users, quizzes, live games, bans and admin roles
- [feat] Quiz editor warns before leaving with unsaved changes
- [feat] Game stats can be removed
- [feat] Usage tracking
- [security] Usage limits on quizzes and games
- [style] Link icon refreshed
- [style] New default character style in game
