let _pageLoadBeaconSent = false,
	_TDO = { 
	"event": [],
	"getEventData": () => { let eventData = structuredClone( _TDO.event ); _TDO.event = []; return eventData; },
	"propositions": [],
	"addProposition": ( proposition ) => { 
		
		_TDO.propositions.push( proposition );

		if ( _pageLoadBeaconSent ) {
				
			_sendDecisionScopeNotification();

		}
	
	},
	"getPropositions": () => { let propositions = structuredClone( _TDO.propositions ); _TDO.propositions = []; return propositions; }	
};


/**
 * Called by the Experimentation team to pass data to analytics for reporting.
 * @param {string} key - The key of the data to be sent, generally the target activityid.
 * @param {string} value - The value of the data to be sent.
 * example: sendTargetData("1234","success");
 */
const sendTargetData = ( key = "", value = "" ) => {

	//Exit early if no data passed in
	if ( !key || !value ) {

		return false;

	}	
	
	_TDO.event.push( `${key}:${value}` );

	if ( _pageLoadBeaconSent ) {
				
		_sendTargetDataNotification();

	}

	return true

};

const _eventPush = (obj) => {

	//Send data to analytics
	if (Array.isArray(window.top?.digitalData?.event)) {

		window.top.digitalData.event.push(obj);

	}

};

const _sendTargetDataNotification = () => {
	
	_eventPush({
		"category": {
			"primaryCategory": "batch"
		},
		"eventInfo": {
			"eventName": "target data"
		},
		"data": _TDO.getEventData()
	});

	
}
const _sendDecisionScopeNotification = () => {

	_eventPush ({
		"category": {
			"primaryCategory": "batch"
		},
		"eventInfo": {
			"eventName": "target custom decision scope"
		},
		"propositionCount": _TDO.propositions.length
	});	

}

const init = () => {

	document.addEventListener('aape|beaconsent', function (event) {
		console.log(LOG_PREFIX + " -- aape|beaconsent: ", event);

		const data = event.detail || {},
			beaconType = data.beaconType || "";

		if (beaconType === 't' && data.isPageLoadBeacon) {

			_pageLoadBeaconSent = true;

		}

		//  Notification that we sent proposition data to analytics
		if (data.propositionLength) {
			
			_sendDecisionScopeNotification();

		}

		//  Notification that we sent target event data to analytics
		if (data.targetEventDataLength) {
		
			_sendTargetDataNotification();

		}

	});

	return _TDO;
}

export {	
    init,
	sendTargetData
};
