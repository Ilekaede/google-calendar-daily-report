function doPost(e) {
  const SECRET_TOKEN = PropertiesService.getScriptProperties().getProperty('MY_API_TOKEN');
  const CALENDAR_ID = PropertiesService.getScriptProperties().getProperty('CALENDAR_ID');
  const body = JSON.parse(e.postData.contents);
  if (body.token !== SECRET_TOKEN) {
    return ContentService.createTextOutput(JSON.stringify({ error: "Unauthorized" }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  const myCalendar = CalendarApp.getCalendarById(CALENDAR_ID);
  const today = new Date();
  const events = myCalendar.getEventsForDay(today);

  const items = events.map(event => {
    const attendees = event.getGuestList().map(guest => ({
      displayName: guest.getName() || null,
      email: guest.getEmail(),
      self: false
    }));

    return {
      summary: event.getTitle(),
      attendees: attendees
    };
  });

  return ContentService.createTextOutput(JSON.stringify({ items: items }))
    .setMimeType(ContentService.MimeType.JSON);
}
