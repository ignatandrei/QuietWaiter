Feature: QuietWaiter dining phrases
  As a diner
  I want a quiet, offline-friendly phrase helper
  So that restaurant staff understand my preferences

  @desktop
  Scenario: Display an initial English phrase
    Given the QuietWaiter app is open
    Then English is selected
    And the displayed phrase is an English phrase
    And phrase controls are enabled

  @desktop
  Scenario: Cycle through English phrases without immediate repeats
    Given the QuietWaiter app is open
    When I select Next phrase 29 times
    Then all 30 English phrases have been displayed
    When I select Next phrase once
    Then the displayed phrase differs from the previous phrase

  @mobile
  Scenario: Change language and remember it
    Given the QuietWaiter app is open
    When I select Romanian
    Then the displayed phrase is a Romanian phrase
    And Romanian is selected
    When I reload the app
    Then Romanian is selected
    And the displayed phrase is a Romanian phrase

  @desktop
  Scenario: Show loading while phrase data is pending
    Given phrase loading is delayed
    And the QuietWaiter app is open
    Then Loading phrases appears
    And language and phrase controls are disabled

  @desktop
  Scenario: Retry when phrase data cannot load
    Given phrase loading fails
    And the QuietWaiter app is open
    Then the offline phrase error appears
    And a Retry control is available
    When phrase loading is restored
    And I select Retry
    Then the displayed phrase is an English phrase

  @desktop
  Scenario: Select multiple tags with union semantics
    Given the QuietWaiter app is open
    When I select the direct tag
    And I select the formal tag
    Then no tag selection is a phrase requirement
    And the displayed phrase has the direct or formal tag

  @desktop
  Scenario: Search and clear tags in the tag menu
    Given the QuietWaiter app is open
    Then the total phrase count is displayed
    And every tag displays its phrase count
    When I select the direct tag
    Then the selected tag count is 1
    When I open the tag menu
    And I search for formal tags
    Then only matching formal tags are shown
    When I clear tag selection
    Then the tag menu is closed
    And the selected tag count is 0

  @mobile
  Scenario: Close the tag menu with Escape or outside click
    Given the QuietWaiter app is open
    When I open the tag menu
    And I press Escape
    Then the tag menu is closed
    When I open the tag menu
    And I select outside the tag menu
    Then the tag menu is closed

  @desktop
  Scenario: Close the tag menu after selecting every tag
    Given the QuietWaiter app is open
    When I open the tag menu
    And I select every tag
    Then the tag menu is closed
    And the selected tag count equals the available tag count

  @mobile
  Scenario: Remember selected tags
    Given the QuietWaiter app is open
    When I select the direct tag
    And I reload the app
    Then the direct tag is selected
    And the displayed phrase has the direct tag

  @desktop
  Scenario: Reset the cycle when tags change
    Given the QuietWaiter app is open
    When I select the direct tag
    And I select Next phrase
    And I remove the direct tag
    Then the displayed phrase is an English phrase

  @mobile
  Scenario: Continue displaying the app while offline
    Given the QuietWaiter app is open
    And the service worker is ready
    When the browser is offline
    And I reload the app
    Then QuietWaiter is displayed
    And the displayed phrase is an English phrase

  @desktop
  Scenario: Open the About page and return
    Given the QuietWaiter app is open
    When I select About
    Then the About page is displayed
    And the About page has the phrase data download
    And the About page has the issue link
    And the About page email is rendered
    When I select Back to QuietWaiter
    Then QuietWaiter is displayed

  @mobile
  Scenario: Visit the About page for the first time while offline
    Given the QuietWaiter app is open
    And the service worker is ready
    When the browser is offline
    And I select About
    Then the About page is displayed
    And the About page email is rendered
    When I select Back to QuietWaiter
    Then QuietWaiter is displayed
    And the displayed phrase is an English phrase
