from fastapi import FastAPI, WebSocket 
from service.gemini import get_response_stream
from collections import defaultdict
import uuid

app = FastAPI()

# Lưu lịch sử trò chuyện theo session_id
chat_history = defaultdict(list)


@app.get("/")
def welcome():
    return {"message": "Hello World"}

@app.post("/")
def welcome_post():
    return {"message": "Hello World"}


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    # Tạo session ID cho mỗi connection
    session_id = str(uuid.uuid4())
    
    while True:
        data = await websocket.receive_text()
        
        # Lưu message của user vào lịch sử
        chat_history[session_id].append({"role": "user", "content": data})
        
        # Lấy lịch sử để gửi vào model
        history = chat_history[session_id]
        
        # Stream response và tích lũy để lưu
        full_response = ""
        for chunk in get_response_stream(data, history):
            full_response += chunk
            await websocket.send_text(chunk)
        
        # Lưu response của assistant vào lịch sử
        chat_history[session_id].append({"role": "assistant", "content": full_response})

# if __name__ == "__main__":
#     import uvicorn
#     uvicorn.run(app, host="0.0.0.0", port=8000)
