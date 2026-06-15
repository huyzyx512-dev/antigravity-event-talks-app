from flask import Flask, jsonify, render_template, request
import xml.etree.ElementTree as ET
import requests
import re

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    try:
        response = requests.get(FEED_URL, timeout=10)
        response.raise_for_status()
        
        # Parse XML
        # Atom namespace
        namespaces = {'atom': 'http://www.w3.org/2005/Atom'}
        root = ET.fromstring(response.content)
        
        feed_title = root.find('atom:title', namespaces)
        feed_title_text = feed_title.text if feed_title is not None else "BigQuery Release Notes"
        
        feed_updated = root.find('atom:updated', namespaces)
        feed_updated_text = feed_updated.text if feed_updated is not None else ""
        
        entries = []
        for entry in root.findall('atom:entry', namespaces):
            title = entry.find('atom:title', namespaces)
            title_text = title.text if title is not None else ""
            
            updated = entry.find('atom:updated', namespaces)
            updated_text = updated.text if updated is not None else ""
            
            entry_id = entry.find('atom:id', namespaces)
            entry_id_text = entry_id.text if entry_id is not None else ""
            
            link = entry.find("atom:link[@rel='alternate']", namespaces)
            link_href = link.attrib.get('href', '') if link is not None else ""
            if not link_href:
                link = entry.find("atom:link", namespaces)
                link_href = link.attrib.get('href', '') if link is not None else ""
                
            content = entry.find('atom:content', namespaces)
            content_html = content.text if content is not None else ""
            
            # Parse individual items in the content html
            # Usually release notes have <h3>Type</h3> followed by description
            # E.g., <h3>Feature</h3><p>description...</p>
            # Let's extract items so we can filter and classify them in the UI
            items = parse_content_items(content_html)
            
            entries.append({
                'title': title_text,
                'updated': updated_text,
                'id': entry_id_text,
                'link': link_href,
                'content_raw': content_html,
                'items': items
            })
            
        return {
            'success': True,
            'title': feed_title_text,
            'updated': feed_updated_text,
            'entries': entries
        }
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }

def parse_content_items(content_html):
    """
    Split content_html by <h3> tags and group each header with its subsequent html elements.
    """
    if not content_html:
        return []
    
    # Regex to find <h3>Tags</h3> and match their content until the next <h3> or end of string
    # E.g. <h3>Feature</h3> ... content ...
    pattern = re.compile(r'<h3>(.*?)</h3>(.*?)(?=(?:<h3>|$))', re.DOTALL | re.IGNORECASE)
    matches = pattern.findall(content_html)
    
    items = []
    for match in matches:
        item_type = match[0].strip()
        item_body = match[1].strip()
        items.append({
            'type': item_type,
            'body': item_body
        })
        
    # Fallback if no <h3> tag is found but there is content
    if not items and content_html.strip():
        items.append({
            'type': 'General',
            'body': content_html.strip()
        })
        
    return items

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    feed_data = fetch_and_parse_feed()
    if feed_data['success']:
        return jsonify(feed_data)
    else:
        return jsonify({'error': feed_data['error']}), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
