from langchain_google_genai import ChatGoogleGenerativeAI
from langchain.messages import HumanMessage, AIMessage
from typing import List, Dict, Optional
import os
from dotenv import load_dotenv
load_dotenv()

model = ChatGoogleGenerativeAI(model="gemini-2.5-flash", google_api_key=os.getenv("GOOGLE_API_KEY"))

def get_response_stream(prompt: str, history: Optional[List[Dict[str, str]]] = None):
    """Stream response từ Gemini model với lịch sử trò chuyện"""
    # Tạo messages từ lịch sử
    messages = []
    if history:
        for msg in history:
            if msg["role"] == "user":
                messages.append(HumanMessage(content=msg["content"]))
            elif msg["role"] == "assistant":
                messages.append(AIMessage(content=msg["content"]))
    
    # Thêm prompt hiện tại
    messages.append(HumanMessage(content=prompt))
    
    # Stream response
    for chunk in model.stream(messages):
        if not hasattr(chunk, 'content') or not chunk.content:
            continue
            
        content = chunk.content
        
        # Xử lý nếu content là list chứa các dictionary
        if isinstance(content, list):
            # Lọc và extract text từ các phần tử có type='text' và không có extras
            for item in content:
                if isinstance(item, dict):
                    # Chỉ lấy text nếu type là 'text', có key 'text', và KHÔNG có extras
                    if item.get('type') == 'text' and 'text' in item and 'extras' not in item:
                        text_value = item['text']
                        if text_value is not None and isinstance(text_value, str):
                            yield text_value
                elif isinstance(item, str):
                    yield item
        
        # Xử lý nếu content là dictionary
        elif isinstance(content, dict):
            # Chỉ lấy text nếu có type='text', có key 'text', và KHÔNG có extras
            if content.get('type') == 'text' and 'text' in content and 'extras' not in content:
                text_value = content['text']
                if text_value is not None and isinstance(text_value, str):
                    yield text_value
            # Bỏ qua hoàn toàn nếu có extras hoặc không có text hợp lệ
        
        # Nếu content là string trực tiếp
        elif isinstance(content, str):
            yield content