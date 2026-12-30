--!strict
-- AARK AI Roblox Studio Bridge Plugin (Server Script Plugin)
-- Requires HTTP Requests enabled in Game Settings > Security.
-- IMPORTANT: Always review queued scripts/builds before approving them in AARK AI.

local HttpService = game:GetService("HttpService")
local ChangeHistoryService = game:GetService("ChangeHistoryService")
local ServerScriptService = game:GetService("ServerScriptService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local StarterPlayer = game:GetService("StarterPlayer")

local DEFAULT_BASE_URL = "http://localhost:3000"
local BRIDGE_TOKEN = "" -- Paste your ROBLOX_BRIDGE_TOKEN here inside Studio plugin settings
local POLL_INTERVAL_SECONDS = 5

local toolbar = plugin:CreateToolbar("AARK AI")
local toggleBtn = toolbar:CreateButton(
	"AARK Bridge",
	"Open AARK AI Studio Bridge panel",
	"rbxassetid://4458901886"
)

local widgetInfo = DockWidgetPluginGuiInfo.new(
	Enum.InitialDockState.Right,
	false,
	false,
	320,
	260,
	260,
	200
)

local widget = plugin:CreateDockWidgetPluginGui("AARKStudioBridgeWidget", widgetInfo)
widget.Title = "AARK AI Bridge"

local root = Instance.new("Frame")
root.Size = UDim2.fromScale(1, 1)
root.BackgroundColor3 = Color3.fromRGB(20, 39, 43)
root.BorderSizePixel = 0
root.Parent = widget

local padding = Instance.new("UIPadding")
padding.PaddingTop = UDim.new(0, 12)
padding.PaddingLeft = UDim.new(0, 12)
padding.PaddingRight = UDim.new(0, 12)
padding.PaddingBottom = UDim.new(0, 12)
padding.Parent = root

local statusLabel = Instance.new("TextLabel")
statusLabel.Size = UDim2.new(1, 0, 0, 44)
statusLabel.BackgroundTransparency = 1
statusLabel.TextColor3 = Color3.fromRGB(230, 238, 240)
statusLabel.TextXAlignment = Enum.TextXAlignment.Left
statusLabel.TextWrapped = true
statusLabel.Font = Enum.Font.SourceSansBold
statusLabel.TextSize = 15
statusLabel.Text = "AARK Bridge: Disconnected"
statusLabel.Parent = root

local urlBox = Instance.new("TextBox")
urlBox.Size = UDim2.new(1, 0, 0, 30)
urlBox.Position = UDim2.fromOffset(0, 52)
urlBox.BackgroundColor3 = Color3.fromRGB(28, 52, 57)
urlBox.TextColor3 = Color3.fromRGB(255, 255, 255)
urlBox.PlaceholderText = "Server URL (e.g. https://...)"
urlBox.Text = DEFAULT_BASE_URL
urlBox.Font = Enum.Font.Code
urlBox.TextSize = 13
urlBox.Parent = root

local tokenBox = Instance.new("TextBox")
tokenBox.Size = UDim2.new(1, 0, 0, 30)
tokenBox.Position = UDim2.fromOffset(0, 90)
tokenBox.BackgroundColor3 = Color3.fromRGB(28, 52, 57)
tokenBox.TextColor3 = Color3.fromRGB(255, 255, 255)
tokenBox.PlaceholderText = "ROBLOX_BRIDGE_TOKEN"
tokenBox.Text = BRIDGE_TOKEN
tokenBox.Font = Enum.Font.Code
tokenBox.TextSize = 13
tokenBox.Parent = root

local connectBtn = Instance.new("TextButton")
connectBtn.Size = UDim2.new(1, 0, 0, 34)
connectBtn.Position = UDim2.fromOffset(0, 132)
connectBtn.BackgroundColor3 = Color3.fromRGB(245, 193, 32)
connectBtn.TextColor3 = Color3.fromRGB(20, 39, 43)
connectBtn.Font = Enum.Font.SourceSansBold
connectBtn.TextSize = 15
connectBtn.Text = "Start Polling Approved Queue"
connectBtn.Parent = root

local noteLabel = Instance.new("TextLabel")
noteLabel.Size = UDim2.new(1, 0, 0, 64)
noteLabel.Position = UDim2.fromOffset(0, 176)
noteLabel.BackgroundTransparency = 1
noteLabel.TextColor3 = Color3.fromRGB(165, 192, 198)
noteLabel.TextXAlignment = Enum.TextXAlignment.Left
noteLabel.TextWrapped = true
noteLabel.Font = Enum.Font.SourceSans
noteLabel.TextSize = 13
noteLabel.Text = "Safety: Scripts are placed disabled as reviewable drafts inside ServerScriptService/AARK_Drafts with an Undo waypoint."
noteLabel.Parent = root

local isPolling = false

local function getTargetContainer(name: string): Instance
	if name == "ReplicatedStorage" then
		return ReplicatedStorage
	elseif name == "StarterPlayerScripts" then
		return StarterPlayer:WaitForChild("StarterPlayerScripts")
	end
	local folder = ServerScriptService:FindFirstChild("AARK_Drafts")
	if not folder then
		folder = Instance.new("Folder")
		folder.Name = "AARK_Drafts"
		folder.Parent = ServerScriptService
	end
	return folder
end

local function reportJob(baseUrl: string, token: string, jobId: string, status: string, report: string)
	pcall(function()
		HttpService:RequestAsync({
			Url = baseUrl .. "/api/bridge/report",
			Method = "POST",
			Headers = {
				["Content-Type"] = "application/json",
				["Authorization"] = "Bearer " .. token,
			},
			Body = HttpService:JSONEncode({
				jobId = jobId,
				status = status,
				report = report,
			}),
		})
	end)
end

local function processJob(baseUrl: string, token: string, job: any)
	ChangeHistoryService:SetWaypoint("AARK_Before_" .. tostring(job.id))
	local ok, err = pcall(function()
		local container = getTargetContainer(tostring(job.targetService or "ServerScriptService"))
		local scriptInst = Instance.new("Script")
		scriptInst.Name = "AARK_" .. tostring(job.title or "Draft"):gsub("[^%w_]", "_")
		scriptInst.Source = tostring(job.luauCode or "")
		-- Never auto-execute untrusted code; keep disabled until developer enables it
		scriptInst.Disabled = true
		scriptInst.Parent = container
	end)
	ChangeHistoryService:SetWaypoint("AARK_After_" .. tostring(job.id))

	if ok then
		statusLabel.Text = "Imported draft: " .. tostring(job.title)
		reportJob(baseUrl, token, tostring(job.id), "executed", "Placed disabled draft with Undo waypoint.")
	else
		statusLabel.Text = "Import failed: " .. tostring(err)
		reportJob(baseUrl, token, tostring(job.id), "failed", tostring(err))
	end
end

local function pollLoop()
	while isPolling do
		local baseUrl = (urlBox.Text or DEFAULT_BASE_URL):gsub("/+$", "")
		local token = tokenBox.Text or ""
		if token == "" then
			statusLabel.Text = "Enter ROBLOX_BRIDGE_TOKEN to connect."
			isPolling = false
			connectBtn.Text = "Start Polling Approved Queue"
			break
		end

		local placeName = HttpService:UrlEncode(game.Name ~= "" and game.Name or "UntitledPlace")
		local ok, response = pcall(function()
			return HttpService:RequestAsync({
				Url = baseUrl .. "/api/bridge/poll?placeName=" .. placeName,
				Method = "GET",
				Headers = {
					["Authorization"] = "Bearer " .. token,
				},
			})
		end)

		if ok and response.Success then
			statusLabel.Text = "Connected to AARK AI (" .. game.Name .. ")"
			local decoded = HttpService:JSONDecode(response.Body)
			if decoded and type(decoded.jobs) == "table" then
				for _, job in ipairs(decoded.jobs) do
					processJob(baseUrl, token, job)
				end
			end
		else
			statusLabel.Text = "Connection waiting: " .. tostring(response and response.StatusCode or response)
		end

		task.wait(POLL_INTERVAL_SECONDS)
	end
end

connectBtn.MouseButton1Click:Connect(function()
	isPolling = not isPolling
	if isPolling then
		connectBtn.Text = "Stop Polling"
		statusLabel.Text = "Connecting..."
		task.spawn(pollLoop)
	else
		connectBtn.Text = "Start Polling Approved Queue"
		statusLabel.Text = "AARK Bridge: Disconnected"
	end
end)

toggleBtn.Click:Connect(function()
	widget.Enabled = not widget.Enabled
end)
